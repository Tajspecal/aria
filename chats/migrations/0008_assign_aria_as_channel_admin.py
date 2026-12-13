from django.conf import settings
from django.db import migrations


def assign_aria_to_channels(apps, schema_editor):
    app_label, model_name = settings.AUTH_USER_MODEL.split('.')
    User = apps.get_model(app_label, model_name)
    Channel = apps.get_model('chats', 'Channel')
    database = schema_editor.connection.alias
    administrator = User.objects.using(database).filter(
        username='aria',
    ).first()
    if administrator is not None:
        Channel.objects.using(database).all().update(
            administrator_id=administrator.pk,
        )


def unassign_aria_from_channels(apps, schema_editor):
    app_label, model_name = settings.AUTH_USER_MODEL.split('.')
    User = apps.get_model(app_label, model_name)
    Channel = apps.get_model('chats', 'Channel')
    database = schema_editor.connection.alias
    administrator = User.objects.using(database).filter(
        username='aria',
    ).first()
    if administrator is not None:
        Channel.objects.using(database).filter(
            administrator_id=administrator.pk,
        ).update(administrator_id=None)


class Migration(migrations.Migration):

    dependencies = [
        ('chats', '0007_channel_administrator'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(
            assign_aria_to_channels,
            unassign_aria_from_channels,
        ),
    ]
