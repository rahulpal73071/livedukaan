from rest_framework import serializers
from .models import Buyer


class BuyerSerializer(serializers.ModelSerializer):
    # Use SerializerMethodField so it calls the model @property directly
    # and never tries to set the value back onto the instance
    total_orders = serializers.SerializerMethodField()
    total_purchase_amount = serializers.SerializerMethodField()

    class Meta:
        model = Buyer
        fields = ['id', 'name', 'phone', 'location', 'notes',
                  'total_orders', 'total_purchase_amount', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_total_orders(self, obj):
        # Use annotated value if present (efficient), else fall back to @property
        if hasattr(obj, 'orders_count') and obj.orders_count is not None:
            return obj.orders_count
        return obj.total_orders

    def get_total_purchase_amount(self, obj):
        if hasattr(obj, 'orders_total') and obj.orders_total is not None:
            return float(obj.orders_total)
        return float(obj.total_purchase_amount)


class BuyerMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Buyer
        fields = ['id', 'name', 'phone', 'location']