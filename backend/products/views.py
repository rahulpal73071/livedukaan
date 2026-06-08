from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from accounts.permissions import IsAdmin, IsAdminOrManager, IsApproved
from accounts.models import User
from .models import Category, Product, InventoryLog
from .serializers import (CategorySerializer, ProductSerializer,
                          RestockSerializer, InventoryLogSerializer)
from .filters import ProductFilter
from core.utils import create_notification, create_audit_log

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    search_fields = ['name', 'description']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsApproved()]

class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    filterset_class = ProductFilter
    search_fields = ['name', 'description', 'category__name', 'farm__farm_name']
    ordering_fields = ['name', 'actual_rate', 'quantity', 'created_at']

    def get_queryset(self):
        user = self.request.user
        qs = Product.objects.select_related('category', 'farm', 'manager')
        if user.role == User.Role.MANAGER:
            return qs.filter(farm=user.farm)
        if user.role == User.Role.TEAM_MEMBER:
            return qs.filter(active_status=True, farm__active_status=True)
        return qs

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'restock']:
            return [IsAdminOrManager()]
        return [IsApproved()]

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == User.Role.MANAGER:
            serializer.save(farm=user.farm, manager=user)
        else:
            serializer.save()

    @action(detail=True, methods=['post'])
    def restock(self, request, pk=None):
        product = self.get_object()
        serializer = RestockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        qty = serializer.validated_data['quantity']
        notes = serializer.validated_data.get('notes', '')
        with transaction.atomic():
            product.quantity += qty
            product.save()
            InventoryLog.objects.create(
                product=product, action_type=InventoryLog.ActionType.INCREASE,
                quantity_change=qty, quantity_after=product.quantity,
                performed_by=request.user, notes=notes)
        create_audit_log(request.user, 'RESTOCK_PRODUCT', 'Product', product.id, notes=notes)
        return Response(ProductSerializer(product).data)

    @action(detail=True, methods=['get'])
    def inventory_logs(self, request, pk=None):
        product = self.get_object()
        logs = product.inventory_logs.all()
        serializer = InventoryLogSerializer(logs, many=True)
        return Response(serializer.data)

class InventoryLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = InventoryLog.objects.select_related('product', 'performed_by').all()
    serializer_class = InventoryLogSerializer
    permission_classes = [IsApproved]
    filterset_fields = ['product', 'action_type', 'performed_by']
    ordering_fields = ['created_at']
