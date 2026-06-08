from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import IsApproved, IsAdminOrManager
from accounts.models import User
from orders.models import Order
from .models import Delivery
from .serializers import DeliverySerializer, DeliveryStatusSerializer
from core.utils import create_notification, create_audit_log

STATUS_ORDER = ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED']

class DeliveryViewSet(viewsets.ModelViewSet):
    serializer_class = DeliverySerializer
    filterset_fields = ['status', 'assigned_to', 'order']

    def get_queryset(self):
        user = self.request.user
        qs = Delivery.objects.select_related('order', 'assigned_to', 'assigned_by', 'order__buyer', 'order__product')
        if user.role == User.Role.TEAM_MEMBER:
            return qs.filter(assigned_to=user)
        if user.role == User.Role.MANAGER:
            return qs.filter(order__farm=user.farm)
        return qs

    def get_permissions(self):
        if self.action == 'create':
            return [IsAdminOrManager()]
        return [IsApproved()]

    def perform_create(self, serializer):
        order = serializer.validated_data['order']
        delivery = serializer.save(assigned_by=self.request.user)
        order.order_status = Order.OrderStatus.ASSIGNED
        order.save()
        if delivery.assigned_to:
            create_notification(delivery.assigned_to, 'DELIVERY_ASSIGNED',
                f'New delivery assigned',
                f'You have been assigned delivery for order from {order.buyer.name}.')
        create_audit_log(self.request.user, 'ASSIGN_DELIVERY', 'Delivery', delivery.id)

    @action(detail=True, methods=['patch'])
    def update_status(self, request, pk=None):
        delivery = self.get_object()
        if request.user.role == User.Role.TEAM_MEMBER and delivery.assigned_to != request.user:
            return Response({'error': 'Not authorized.'}, status=status.HTTP_403_FORBIDDEN)
        serializer = DeliveryStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data['status']
        current_idx = STATUS_ORDER.index(delivery.status) if delivery.status in STATUS_ORDER else -1
        new_idx = STATUS_ORDER.index(new_status)
        if new_idx < current_idx:
            return Response({'error': 'Cannot move to a previous status.'}, status=status.HTTP_400_BAD_REQUEST)
        delivery.status = new_status
        if serializer.validated_data.get('notes'):
            delivery.notes = serializer.validated_data['notes']
        delivery.save()
        order = delivery.order
        status_map = {'PICKED_UP': Order.OrderStatus.PICKED_UP, 'IN_TRANSIT': Order.OrderStatus.IN_TRANSIT, 'DELIVERED': Order.OrderStatus.DELIVERED}
        if new_status in status_map:
            order.order_status = status_map[new_status]
            order.save()
        create_audit_log(request.user, f'DELIVERY_{new_status}', 'Delivery', delivery.id)
        return Response(DeliverySerializer(delivery).data)
