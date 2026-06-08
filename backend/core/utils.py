def create_notification(user, notif_type, title, body):
    from .models import Notification
    try:
        Notification.objects.create(user=user, type=notif_type, title=title, body=body)
    except Exception:
        pass

def create_audit_log(user, action, entity_type, entity_id=None, old_value=None, new_value=None, notes=''):
    from .models import AuditLog
    try:
        AuditLog.objects.create(
            user=user, action=action, entity_type=entity_type,
            entity_id=str(entity_id) if entity_id else '',
            old_value=old_value, new_value=new_value, notes=notes)
    except Exception:
        pass
