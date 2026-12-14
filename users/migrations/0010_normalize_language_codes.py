from django.db import migrations


LANGUAGE_CODE_RENAMES = {
    'tg': 'tj',
    'tgk': 'tj',
    'fas': 'pes',
    'fa': 'pes',
}


def normalize_language_codes(apps, schema_editor):
    database = schema_editor.connection.alias
    Profile = apps.get_model('users', 'Profile')
    Channel = apps.get_model('chats', 'Channel')
    GroupConversation = apps.get_model('chats', 'GroupConversation')

    for old_code, new_code in LANGUAGE_CODE_RENAMES.items():
        Profile.objects.using(database).filter(
            learning_language=old_code,
        ).update(learning_language=new_code)
        Channel.objects.using(database).filter(
            language=old_code,
        ).update(language=new_code)
        GroupConversation.objects.using(database).filter(
            language=old_code,
        ).update(language=new_code)

    Channel.objects.using(database).filter(pk='ch_fas').update(
        name='Персидский (pes)',
        initial='PES',
    )


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0009_channelsubscription_last_read_at'),
        ('chats', '0011_set_farsi_channel_country'),
    ]

    operations = [
        migrations.RunPython(
            normalize_language_codes,
            migrations.RunPython.noop,
        ),
    ]
