from django.db import migrations


def set_farsi_channel_country(apps, schema_editor):
    Channel = apps.get_model('chats', 'Channel')
    Channel.objects.using(schema_editor.connection.alias).filter(
        pk='ch_fas',
    ).update(country_code='IR')


class Migration(migrations.Migration):

    dependencies = [
        ('chats', '0010_channel_country_code'),
    ]

    operations = [
        migrations.RunPython(
            set_farsi_channel_country,
            migrations.RunPython.noop,
        ),
    ]
