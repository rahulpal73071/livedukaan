import uuid
from django.db import models

class Notification(models.Model):
    class Type(models.TextChoices):
        NEW_ORDER = 'NEW_ORDER', 'New Order'
        DELIVERY_ASSIGNED = 'DELIVERY_ASSIGNED', 'Delivery Assigned'
        PAYMENT_PENDING = 'PAYMENT_PENDING', 'Payment Pending'
        LOW_STOCK = 'LOW_STOCK', 'Low Stock Warning'
        USER_APPROVAL = 'USER_APPROVAL', 'User Approval Request'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('accounts.User', on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=30, choices=Type.choices)
    title = models.CharField(max_length=200)
    body = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

class AuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True)
    action = models.CharField(max_length=100)
    entity_type = models.CharField(max_length=100)
    entity_id = models.CharField(max_length=100, blank=True)
    old_value = models.JSONField(null=True, blank=True)
    new_value = models.JSONField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'audit_logs'
        ordering = ['-created_at']

class GlobalSettings(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    key = models.CharField(max_length=100, unique=True)
    value = models.TextField()
    updated_by = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'global_settings'
        verbose_name_plural = 'global settings'

    def __str__(self):
        return f"{self.key} = {self.value}"
