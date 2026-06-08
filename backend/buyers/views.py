from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum, Count
from accounts.permissions import IsApproved
from .models import Buyer
from .serializers import BuyerSerializer


class BuyerViewSet(viewsets.ModelViewSet):
    serializer_class = BuyerSerializer
    permission_classes = [IsApproved]
    search_fields = ['name', 'phone', 'location']
    ordering_fields = ['name', 'created_at']

    def get_queryset(self):
        qs = Buyer.objects.all()
        search = self.request.query_params.get('search', '')
        if search:
            qs = qs.filter(name__icontains=search) | qs.filter(phone__icontains=search)
        # Annotate with different names to avoid clashing with model @property
        return qs.annotate(
            orders_count=Count('orders'),
            orders_total=Sum('orders__total_amount')
        )

    @action(detail=False, methods=['get'])
    def search_phone(self, request):
        phone = request.query_params.get('phone', '')
        if len(phone) < 5:
            return Response({'results': []})
        buyers = Buyer.objects.filter(phone__icontains=phone)[:5]
        serializer = BuyerSerializer(buyers, many=True)
        return Response({'results': serializer.data})