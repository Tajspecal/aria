from django import forms

from .language_catalog import SUPPORTED_LANGUAGE_CODES, normalize_language_code
from .models import Profile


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
