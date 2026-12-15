from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError

from interface.language_catalog import (
    SUPPORTED_LANGUAGE_CODES,
    normalize_language_code,
)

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
    class Meta:
        model = Profile
        fields = ('display_name', 'country_code', 'bio', 'theme_idx')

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
