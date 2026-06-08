import uuid
from django.db import models

class Farm(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    farm_name = models.CharField(max_length=200)
    location = models.TextField()
    nearest_city = models.CharField(max_length=100)
    area = models.FloatField(help_text='Area in acres')
    manager = models.ForeignKey('accounts.User', null=True, blank=True,
                                on_delete=models.SET_NULL, related_name='managed_farms')
    active_status = models.BooleanField(default=True)
    sales_enabled = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'farms'
        ordering = ['-created_at']

    def __str__(self):
        return self.farm_name
