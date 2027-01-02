from django.conf import settings
from django.db import models


class LessonContent(models.Model):
    lesson_number = models.PositiveSmallIntegerField(
        unique=True,
        choices=[(number, f'Урок {number}') for number in range(1, 21)],
        verbose_name='Урок',
    )
    legacy_content = models.TextField(
        blank=True,
        editable=False,
        verbose_name='Старый текст',
    )
    legacy_source = models.TextField(
        blank=True,
        editable=False,
        verbose_name='Старый исходный код',
    )
    visual_overrides = models.JSONField(
        blank=True,
        default=dict,
        verbose_name='Визуальные изменения',
    )
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Изменено')

    class Meta:
        ordering = ('lesson_number',)
        verbose_name = 'текст урока'
        verbose_name_plural = 'тексты уроков'

    def __str__(self):
        return self.get_lesson_number_display()


class LessonComment(models.Model):
    lesson = models.ForeignKey(
        LessonContent,
        on_delete=models.CASCADE,
        related_name='comments',
        verbose_name='Урок',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='lesson_comments',
        verbose_name='Пользователь',
    )
    reply_to = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='replies',
        verbose_name='Ответ на комментарий',
    )
    content = models.CharField(max_length=1000, verbose_name='Комментарий')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Добавлен')
    is_deleted = models.BooleanField(default=False, verbose_name='Удалён')

    class Meta:
        ordering = ('-created_at', '-pk')
        indexes = [
            models.Index(fields=('lesson', '-created_at'), name='lesson_comment_order_idx'),
        ]
        verbose_name = 'комментарий к уроку'
        verbose_name_plural = 'комментарии к урокам'

    def __str__(self):
        return f'Комментарий к {self.lesson}'
