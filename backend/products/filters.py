import django_filters
from .models import Product

class ProductFilter(django_filters.FilterSet):
    min_price = django_filters.NumberFilter(field_name='actual_rate', lookup_expr='gte')
    max_price = django_filters.NumberFilter(field_name='actual_rate', lookup_expr='lte')
    low_stock = django_filters.BooleanFilter(method='filter_low_stock')

    class Meta:
        model = Product
        fields = ['category', 'farm', 'active_status', 'manager']

    def filter_low_stock(self, queryset, name, value):
        if value:
            from django.db.models import F
            return queryset.filter(quantity__lte=F('low_stock_threshold'))
        return queryset
