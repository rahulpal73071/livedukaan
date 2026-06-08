from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from accounts.permissions import IsApproved, IsAdminOrManager
from accounts.models import User
from products.models import InventoryLog
from .models import Order
from .serializers import OrderSerializer, OrderCreateSerializer
from core.utils import create_notification, create_audit_log

class OrderViewSet(viewsets.ModelViewSet):
    filterset_fields = ['order_status', 'payment_status', 'farm', 'buyer']
    search_fields = ['buyer__name', 'buyer__phone', 'product__name']
    ordering_fields = ['created_at', 'total_amount']

    def get_serializer_class(self):
        if self.action == 'create':
            return OrderCreateSerializer
        return OrderSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.select_related('buyer', 'farm', 'product', 'created_by')
        if user.role == User.Role.MANAGER:
            return qs.filter(farm=user.farm)
        if user.role == User.Role.TEAM_MEMBER:
            return qs.filter(created_by=user)
        return qs

    def get_permissions(self):
        if self.action in ['confirm', 'complete', 'cancel']:
            return [IsAdminOrManager()]
        return [IsApproved()]

    @action(detail=True, methods=['patch'])
    def confirm(self, request, pk=None):
        order = self.get_object()
        if order.order_status != Order.OrderStatus.NEW:
            return Response({'error': 'Only NEW orders can be confirmed.'}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            product = order.product
            product_locked = type(product).objects.select_for_update().get(pk=product.pk)
            if product_locked.quantity < order.quantity:
                return Response({'error': 'Insufficient stock.'}, status=status.HTTP_400_BAD_REQUEST)
            product_locked.quantity -= order.quantity
            product_locked.save()
            InventoryLog.objects.create(
                product=product_locked, action_type=InventoryLog.ActionType.DECREASE,
                quantity_change=-order.quantity, quantity_after=product_locked.quantity,
                performed_by=request.user, notes=f'Order {str(order.id)[:8]} confirmed')
            order.order_status = Order.OrderStatus.CONFIRMED
            order.save()
            create_audit_log(request.user, 'CONFIRM_ORDER', 'Order', order.id)
            if product_locked.is_low_stock:
                farm_managers = User.objects.filter(farm=product_locked.farm, role=User.Role.MANAGER)
                for mgr in farm_managers:
                    create_notification(mgr, 'LOW_STOCK', f'Low Stock: {product_locked.name}',
                        f'{product_locked.name} is running low. Current stock: {product_locked.quantity} {product_locked.unit}')
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['patch'])
    def cancel(self, request, pk=None):
        order = self.get_object()
        if order.order_status in [Order.OrderStatus.COMPLETED, Order.OrderStatus.CANCELLED]:
            return Response({'error': 'Cannot cancel this order.'}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            if order.order_status == Order.OrderStatus.CONFIRMED:
                product = order.product
                product.quantity += order.quantity
                product.save()
                InventoryLog.objects.create(
                    product=product, action_type=InventoryLog.ActionType.INCREASE,
                    quantity_change=order.quantity, quantity_after=product.quantity,
                    performed_by=request.user, notes=f'Order {str(order.id)[:8]} cancelled - stock returned')
            order.order_status = Order.OrderStatus.CANCELLED
            order.save()
        create_audit_log(request.user, 'CANCEL_ORDER', 'Order', order.id)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['patch'])
    def complete(self, request, pk=None):
        order = self.get_object()
        if order.order_status != Order.OrderStatus.DELIVERED:
            return Response({'error': 'Order must be DELIVERED before completion.', 'warning': 'Order completion requires payment confirmation.'}, status=status.HTTP_400_BAD_REQUEST)
        if order.payment_status != Order.PaymentStatus.PAID:
            return Response({'error': 'Order completion requires payment confirmation.'}, status=status.HTTP_400_BAD_REQUEST)
        order.order_status = Order.OrderStatus.COMPLETED
        order.save()
        create_audit_log(request.user, 'COMPLETE_ORDER', 'Order', order.id)
        return Response(OrderSerializer(order).data)
