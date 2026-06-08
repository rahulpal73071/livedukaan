from django.contrib import admin
from .models import Order

@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ['id', 'buyer', 'product', 'quantity', 'total_amount', 'order_status', 'payment_status', 'created_at']
    list_filter = ['order_status', 'payment_status', 'farm']
    search_fields = ['buyer__name', 'buyer__phone', 'product__name']
    readonly_fields = ['id', 'created_at', 'updated_at']
