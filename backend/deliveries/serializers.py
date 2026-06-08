from rest_framework import serializers
from .models import Delivery
from accounts.serializers import UserMiniSerializer
from orders.serializers import OrderSerializer

class DeliverySerializer(serializers.ModelSerializer):
    assigned_to_detail = UserMiniSerializer(source='assigned_to', read_only=True)
    assigned_by_name = serializers.SerializerMethodField()
    order_detail = serializers.SerializerMethodField()

    class Meta:
        model = Delivery
        fields = ['id', 'order', 'order_detail', 'assigned_to', 'assigned_to_detail',
                  'assigned_by', 'assigned_by_name', 'vehicle_details', 'status',
                  'notes', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at', 'assigned_by']

    def get_assigned_by_name(self, obj):
        return obj.assigned_by.full_name if obj.assigned_by else None

    def get_order_detail(self, obj):
        o = obj.order
        return {'id': str(o.id), 'buyer_name': o.buyer.name, 'buyer_phone': o.buyer.phone,
                'product_name': o.product.name, 'quantity': o.quantity, 'location': o.location}

class DeliveryStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Delivery.Status.choices)
    notes = serializers.CharField(required=False, allow_blank=True)
