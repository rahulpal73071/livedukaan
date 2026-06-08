from rest_framework import viewsets
from accounts.permissions import IsAdminOrManager
from .models import Payment
from .serializers import PaymentSerializer
from core.utils import create_audit_log

class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [IsAdminOrManager]
    filterset_fields = ['order', 'method', 'collected_by']
    ordering_fields = ['collection_date', 'created_at']

    def get_queryset(self):
        from accounts.models import User
        user = self.request.user
        qs = Payment.objects.select_related('order', 'collected_by', 'order__buyer')
        if user.role == User.Role.MANAGER:
            return qs.filter(order__farm=user.farm)
        return qs

    def perform_create(self, serializer):
        payment = serializer.save(collected_by=self.request.user)
        create_audit_log(self.request.user, 'RECORD_PAYMENT', 'Payment', payment.id)
