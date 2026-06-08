import uuid
from django.db import models

class Category(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    active_status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'categories'
        verbose_name_plural = 'categories'
        ordering = ['name']

    def __str__(self):
        return self.name

class Product(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    image = models.ImageField(upload_to='products/', null=True, blank=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='products')
    farm = models.ForeignKey('farms.Farm', on_delete=models.CASCADE, related_name='products')
    manager = models.ForeignKey('accounts.User', null=True, blank=True,
                                on_delete=models.SET_NULL, related_name='managed_products')
    quantity = models.FloatField(default=0)
    unit = models.CharField(max_length=50)
    market_rate = models.DecimalField(max_digits=10, decimal_places=2)
    actual_rate = models.DecimalField(max_digits=10, decimal_places=2)
    description = models.TextField(blank=True)
    active_status = models.BooleanField(default=True)
    low_stock_threshold = models.FloatField(default=10)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'products'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} ({self.farm.farm_name})"

    @property
    def is_low_stock(self):
        return self.quantity <= self.low_stock_threshold

class InventoryLog(models.Model):
    class ActionType(models.TextChoices):
        INCREASE = 'INCREASE', 'Stock Increase'
        DECREASE = 'DECREASE', 'Stock Decrease'
        ADJUSTMENT = 'ADJUSTMENT', 'Manual Adjustment'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='inventory_logs')
    action_type = models.CharField(max_length=20, choices=ActionType.choices)
    quantity_change = models.FloatField()
    quantity_after = models.FloatField()
    performed_by = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'inventory_logs'
        ordering = ['-created_at']
