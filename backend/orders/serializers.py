from decimal import Decimal
from rest_framework import serializers
from .models import Order
from buyers.serializers import BuyerMiniSerializer
from products.serializers import ProductSerializer
from accounts.serializers import UserMiniSerializer

class OrderSerializer(serializers.ModelSerializer):
    buyer_detail = BuyerMiniSerializer(source='buyer', read_only=True)
    product_detail = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    farm_name = serializers.CharField(source='farm.farm_name', read_only=True)

    class Meta:
        model = Order
        fields = ['id', 'buyer', 'buyer_detail', 'farm', 'farm_name', 'product', 'product_detail',
                  'created_by', 'created_by_name', 'quantity', 'total_amount', 'amount_paid',
                  'payment_status', 'order_status', 'location', 'nearest_farm', 'notes',
                  'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at', 'created_by', 'total_amount']

    def get_product_detail(self, obj):
        return {
            'id': str(obj.product.id),
            'name': obj.product.name,
            'unit': obj.product.unit,
            'actual_rate': str(obj.product.actual_rate)
        }

    def get_created_by_name(self, obj):
        return obj.created_by.full_name if obj.created_by else None

    def validate(self, attrs):
        product = attrs.get('product')
        quantity = attrs.get('quantity')
        if product and quantity:
            if product.quantity < quantity:
                raise serializers.ValidationError(
                    f'Insufficient stock. Available: {product.quantity} {product.unit}'
                )
            if not product.active_status:
                raise serializers.ValidationError('Product is not active.')
            if not product.farm.sales_enabled:
                raise serializers.ValidationError('Sales are disabled for this farm.')
        return attrs


class OrderCreateSerializer(serializers.ModelSerializer):
    buyer_name = serializers.CharField(write_only=True, required=False)
    buyer_phone = serializers.CharField(write_only=True)

    class Meta:
        model = Order
        fields = ['buyer_phone', 'buyer_name', 'farm', 'product', 'quantity',
                  'amount_paid', 'payment_status', 'location', 'nearest_farm', 'notes']

    def validate(self, attrs):
        product = attrs.get('product')
        quantity = attrs.get('quantity')
        if product and quantity:
            if product.quantity < Decimal(str(quantity)):
                raise serializers.ValidationError(
                    f'Insufficient stock. Available: {product.quantity}'
                )
            if not product.farm.sales_enabled:
                raise serializers.ValidationError('Sales are disabled for this farm.')
        from core.models import GlobalSettings
        try:
            setting = GlobalSettings.objects.get(key='GLOBAL_SALES_ENABLED')
            if setting.value == 'false':
                raise serializers.ValidationError('Sales are temporarily disabled by administration.')
        except GlobalSettings.DoesNotExist:
            pass
        return attrs

    def create(self, validated_data):
        from buyers.models import Buyer
        buyer_phone = validated_data.pop('buyer_phone')
        buyer_name = validated_data.pop('buyer_name', 'Unknown')
        validated_data.pop('payment_status', None)  # ← pop before **validated_data to avoid duplicate kwarg

        buyer, _ = Buyer.objects.get_or_create(
            phone=buyer_phone,
            defaults={'name': buyer_name}
        )
        product = validated_data['product']
        quantity = Decimal(str(validated_data['quantity']))
        total_amount = product.actual_rate * quantity
        amount_paid = Decimal(str(validated_data.get('amount_paid', 0)))

        if amount_paid >= total_amount:
            payment_status = 'PAID'
        elif amount_paid > 0:
            payment_status = 'PARTIAL'
        else:
            payment_status = 'PENDING'

        return Order.objects.create(
            buyer=buyer,
            total_amount=total_amount,
            payment_status=payment_status,
            created_by=self.context['request'].user,
            **validated_data
        )