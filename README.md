# Physics Notes

Минималистичное приложение для заметок для **ПК (Windows)** и **Android** с оффлайн-режимом и облачной синхронизацией через **Supabase**.

## Возможности
- **Минималистичный интерфейс**: светлая, тёмная и системная темы.
- **Быстрые заметки и Markdown**: режимы «Текст», «Сплит» (на ПК) и «Просмотр» с поддержкой GFM (таблицы, списки задач, код).
- **Папки, закрепление и `#теги`**: теги автоматически извлекаются из текста заметок.
- **Мгновенный поиск**: по заголовкам, тексту и тегам (`Ctrl+K` на ПК).
- **Оффлайн-режим + облачная синхронизация**: все заметки мгновенно сохраняются локально в IndexedDB и автоматически синхронизируются с другими устройствами при подключении Supabase (включая Realtime-обновления).

---

## 1. Настройка облачной синхронизации (Supabase)
1. Создайте бесплатный проект на [supabase.com](https://supabase.com).
2. В разделе **SQL Editor** выполните скрипт из файла [`supabase/schema.sql`](supabase/schema.sql).
3. В разделе **Project Settings → API** скопируйте **Project URL** и **anon public key**.
4. В самом приложении откройте **Синхронизация (Настройки)**, вставьте эти два значения (один раз на ПК и один раз на Android) и войдите под одним email и паролем.

*(По желанию можно указать ключи заранее в `.env` на основе `.env.example` перед сборкой.)*

---

## 2. Запуск и установка на ПК (Windows / Electron)

Разработка (горячая перезагрузка):
```bash
npm run desktop:dev
```

Сборка установщика / портативного `.exe` для Windows:
```bash
npm run desktop:build
```
Готовые файлы появятся в папке `release/`.

---

## 3. Сборка приложения для Android (Capacitor)

Проект Android уже инициализирован в папке `android/`.

### Вариант А: локально (при наличии Android Studio / Android SDK + JDK 21)
```bash
npm run build
npx cap sync android
npx cap open android
```
Либо через Gradle без Android Studio:
```bash
cd android
./gradlew assembleDebug
```
Готовый APK будет лежать в `android/app/build/outputs/apk/debug/app-debug.apk`.

### Вариант Б: без установки Android Studio на ПК (через GitHub Actions)
Залейте проект в репозиторий GitHub — workflow [`.github/workflows/build-android.yml`](.github/workflows/build-android.yml) автоматически соберёт `app-debug.apk` и прикрепит его в Artifacts.

---

## 4. Тесты и проверка
```bash
npm test
npm run typecheck
npm run build
```
