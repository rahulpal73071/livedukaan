import uuid
from django.db import models


class Buyer(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    phone = models.CharField(max_length=15, unique=True, db_index=True)
    location = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'buyers'
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.phone})"

    @property
    def total_orders(self):
        return self.orders.count()

    @property
    def total_purchase_amount(self):
        from django.db.models import Sum
        return self.orders.aggregate(total=Sum('total_amount'))['total'] or 0


from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum, Count
from accounts.permissions import IsApproved, IsAdminOrManager
from .serializers import BuyerSerializer


class BuyerViewSet(viewsets.ModelViewSet):
    serializer_class = BuyerSerializer
    permission_classes = [IsApproved]
    search_fields = ['name', 'phone', 'location']
    ordering_fields = ['name', 'created_at']

    def get_queryset(self):
        # ← renamed annotations to avoid clashing with @property names on the model
        return Buyer.objects.annotate(
            orders_count=Count('orders'),
            orders_total=Sum('orders__total_amount')
        ).all()

    @action(detail=False, methods=['get'])
    def search_phone(self, request):
        phone = request.query_params.get('phone', '')
        if len(phone) < 5:
            return Response({'results': []})
        buyers = Buyer.objects.filter(phone__icontains=phone)[:5]
        serializer = BuyerSerializer(buyers, many=True)
        return Response({'results': serializer.data})