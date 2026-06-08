from rest_framework import serializers
from .models import Payment

class PaymentSerializer(serializers.ModelSerializer):
    collected_by_name = serializers.SerializerMethodField()
    order_buyer = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = ['id', 'order', 'order_buyer', 'amount', 'method', 'collection_date',
                  'collected_by', 'collected_by_name', 'notes', 'created_at']
        read_only_fields = ['id', 'collected_by', 'created_at']

    def get_collected_by_name(self, obj):
        return obj.collected_by.full_name if obj.collected_by else None

    def get_order_buyer(self, obj):
        return obj.order.buyer.name

    def create(self, validated_data):
        from django.db.models import Sum
        payment = super().create(validated_data)
        order = payment.order
        total_paid = order.payments.aggregate(total=Sum('amount'))['total'] or 0
        if total_paid >= order.total_amount:
            order.payment_status = 'PAID'
            order.amount_paid = order.total_amount
        elif total_paid > 0:
            order.payment_status = 'PARTIAL'
            order.amount_paid = total_paid
        order.save()
        return payment
