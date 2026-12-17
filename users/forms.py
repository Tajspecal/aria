from datetime import timedelta

from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from interface.language_catalog import (
    SUPPORTED_LANGUAGE_CODES,
    normalize_language_code,
)
from interface.translations import get_ui_text

from .models import Profile


class RegistrationForm(UserCreationForm):
    class Meta(UserCreationForm.Meta):
        model = User
        fields = ('username', 'email')

    def clean_username(self):
        username = self.cleaned_data['username'].strip()
        if User.objects.filter(username__iexact=username).exists():
            raise ValidationError('Пользователь с таким именем уже существует.')
        return username

    def clean_email(self):
        email = self.cleaned_data['email'].strip().lower()
        if not email:
            raise ValidationError('Укажите email.')
        if User.objects.filter(email__iexact=email).exists():
            raise ValidationError('Пользователь с таким email уже существует.')
        return email

    def save(self, commit=True):
        user = super().save(commit=False)
        user.email = self.cleaned_data['email']
        if commit:
            user.save()
        return user


class ProfileEditForm(forms.ModelForm):
    username = forms.CharField(max_length=150, required=False)

    class Meta:
        model = Profile
        fields = ('display_name', 'country_code', 'bio', 'theme_idx')

    def __init__(self, *args, **kwargs):
        self.ui_language = kwargs.pop('ui_language', 'ru')
        super().__init__(*args, **kwargs)
        ui = get_ui_text(self.ui_language)
        self.fields['username'].label = ui['username_label']
        self.fields['username'].help_text = ui['username_hint']
        if not self.is_bound and self.instance.pk:
            self.initial['username'] = self.instance.user.username

    def clean_username(self):
        username = (self.cleaned_data.get('username') or '').strip()
        user = self.instance.user
        if not username:
            return user.username

        username_field = User._meta.get_field('username')
        username = username_field.clean(username, user)
        if username == user.username:
            return username

        ui = get_ui_text(self.ui_language)
        if User._default_manager.filter(username__iexact=username).exclude(
            pk=user.pk,
        ).exists():
            raise ValidationError(ui['username_taken_error'])

        changed_at = self.instance.last_username_change_at
        if changed_at and timezone.now() < changed_at + timedelta(days=7):
            raise ValidationError(ui['username_cooldown_error'])
        return username

    def save(self, commit=True):
        profile = super().save(commit=False)
        user = profile.user
        username = self.cleaned_data.get('username') or user.username
        if username != user.username:
            user.username = username
            profile.last_username_change_at = timezone.now()
            if commit:
                with transaction.atomic():
                    user.save(update_fields=('username',))
                    profile.save()
            return profile

        if commit:
            profile.save()
        return profile

    def clean_theme_idx(self):
        value = self.cleaned_data['theme_idx']
        if value > 4:
            raise forms.ValidationError('Выберите один из доступных цветов профиля.')
        return value


class ProfileUpdateForm(forms.ModelForm):
    class Meta:
        model = Profile
        fields = (
            'display_name',
            'country_code',
            'learning_language',
            'bio',
            'theme_idx',
            'public_profile',
            'daily_goal',
            'auto_play_audio',
            'sound_effects',
            'daily_reminder',
            'theme',
            'ui_language',
        )

    def clean_theme_idx(self):
        value = self.cleaned_data['theme_idx']
        if value > 4:
            raise forms.ValidationError('Выберите один из доступных цветов профиля.')
        return value

    def clean_learning_language(self):
        value = normalize_language_code(self.cleaned_data['learning_language'])
        if value not in SUPPORTED_LANGUAGE_CODES:
            raise forms.ValidationError('Выберите язык из каталога.')
        return value
