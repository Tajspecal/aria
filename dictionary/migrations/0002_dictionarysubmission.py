import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class CreateModelAdoptingLegacyTable(migrations.CreateModel):
    def __init__(self, *args, legacy_table, **kwargs):
        self.legacy_table = legacy_table
        super().__init__(*args, **kwargs)

    def database_forwards(self, app_label, schema_editor, from_state, to_state):
        model = to_state.apps.get_model(app_label, self.name)
        existing_tables = set(schema_editor.connection.introspection.table_names())
        if model._meta.db_table in existing_tables:
            return
        if self.legacy_table in existing_tables:
            schema_editor.alter_db_table(
                model,
                self.legacy_table,
                model._meta.db_table,
            )
            return
        super().database_forwards(app_label, schema_editor, from_state, to_state)


class Migration(migrations.Migration):

    dependencies = [
        ('dictionary', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        CreateModelAdoptingLegacyTable(
            name='DictionarySubmission',
            fields=[
                (
                    'id',
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name='ID',
                    ),
                ),
                ('word_native', models.CharField(max_length=200)),
                ('word_alt', models.CharField(blank=True, max_length=200)),
                ('translation', models.CharField(max_length=500)),
                (
                    'translation_language',
                    models.CharField(
                        choices=[
                            ('ru', 'Russian'),
                            ('tg', 'Tajik'),
                            ('en', 'English'),
                            ('fa', 'Persian'),
                        ],
                        max_length=2,
                    ),
                ),
                (
                    'status',
                    models.CharField(
                        choices=[
                            ('pending', 'Pending review'),
                            ('approved', 'Approved'),
                            ('rejected', 'Rejected'),
                        ],
                        db_index=True,
                        default='pending',
                        max_length=10,
                    ),
                ),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('reviewed_at', models.DateTimeField(blank=True, null=True)),
                ('show_author', models.BooleanField(default=False)),
                (
                    'language',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        to='dictionary.language',
                    ),
                ),
                (
                    'reviewed_by',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='reviewed_dictionary_submissions',
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    'submitted_by',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='dictionary_submissions',
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                'ordering': ('-created_at', '-pk'),
            },
            legacy_table='interface_dictionarysubmission',
        ),
        CreateModelAdoptingLegacyTable(
            name='DictionarySubmissionVote',
            fields=[
                (
                    'id',
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name='ID',
                    ),
                ),
                ('is_correct', models.BooleanField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                (
                    'submission',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='votes',
                        to='dictionary.dictionarysubmission',
                    ),
                ),
                (
                    'user',
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name='dictionary_submission_votes',
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                'constraints': [
                    models.UniqueConstraint(
                        fields=('submission', 'user'),
                        name='unique_dictionary_submission_vote',
                    ),
                ],
            },
            legacy_table='interface_dictionarysubmissionvote',
        ),
    ]
