from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsAdmin, IsAdminOrManager, IsApproved
from accounts.models import User
from .models import Farm
from .serializers import FarmSerializer

class FarmViewSet(viewsets.ModelViewSet):
    serializer_class = FarmSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role == User.Role.ADMIN:
            return Farm.objects.all()
        return Farm.objects.filter(active_status=True)

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsApproved()]

    @action(detail=True, methods=['patch'])
    def toggle_sales(self, request, pk=None):
        farm = self.get_object()
        if request.user.role == User.Role.MANAGER and request.user.farm != farm:
            return Response({'error': 'Not authorized for this farm.'}, status=status.HTTP_403_FORBIDDEN)
        farm.sales_enabled = not farm.sales_enabled
        farm.save()
        return Response({'sales_enabled': farm.sales_enabled, 'message': f"Sales {'enabled' if farm.sales_enabled else 'disabled'} for {farm.farm_name}."})
