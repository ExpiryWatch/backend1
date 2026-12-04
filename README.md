# ExpiryWatch

Веб-приложение для учёта домашних запасов: добавление, редактирование и удаление позиций, контроль сроков годности, поиск, фильтры и сортировка. Есть карточки и таблица, статистика и мобильный интерфейс от 360px.

Фронтенд и API запускаются одним сервером. Стек: Python, FastAPI, Pydantic, SQLAlchemy, SQLite, HTML/CSS/JavaScript.

## Установка

Нужны Git и Python 3.11+. Актуальная объединённая версия находится в ветке `feature/business-rules-integration`:

```bash
git clone --branch feature/business-rules-integration https://github.com/ExpiryWatch/backend1.git
cd backend1
```

Если репозиторий уже клонирован, перейдите в его папку. При отсутствии локальных изменений обновите версию:

```bash
git switch feature/business-rules-integration
git pull --ff-only
```

### Windows — PowerShell

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m app.init_db
.\.venv\Scripts\python.exe -m app.seed
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### macOS / Linux

```bash
python3 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt
./.venv/bin/python -m app.init_db
./.venv/bin/python -m app.seed
./.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Если `.venv` уже создано, первую команду пропустите. Активация окружения не требуется. Все команды выполняйте из корня репозитория.

## Использование

- **Приложение:** http://127.0.0.1:8000/ui/
- **Документация API:** http://127.0.0.1:8000/docs
- Адрес `/` возвращает служебный JSON, интерфейс находится на `/ui/`.

Сервер остановить через **Ctrl+C**. Для повторного запуска достаточно последней команды из инструкции. Отдельный сервер фронтенда не нужен.

Данные хранятся в `pantry.db` и сохраняются после перезапуска. Файл базы не входит в Git. `app.seed` создаёт справочники и шесть примеров в пустой базе; повторный запуск не дублирует позиции. Перед заменой базы сохраните её копию; `app.seed --reset` удаляет данные.

## Правила данных

Обязательны название и количество больше нуля. Дробное количество допускает до двух знаков после запятой и максимум `99999999.99`. Даты необязательны; API принимает формат `YYYY-MM-DD`. Текущая версия разрешает срок годности раньше даты покупки — это отличается от исходного ТЗ и требует согласования перед сдачей. Старая база с ограничением порядка дат может вернуть 409; автоматическая миграция не выполняется.

Статус вычисляется по локальной дате сервера и дате окончания срока:

| Осталось дней | Статус |
| --- | --- |
| Больше 3 | Годен |
| От 0 до 3 включительно | Скоро истекает |
| Меньше 0 | Просрочено |
| Дата не указана | Срок не указан |

## Проверки

На Windows:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Дополнительно — браузерная проверка создания, изменения, удаления, фильтров и мобильного интерфейса:

```powershell
.\.venv\Scripts\python.exe -m pip install playwright==1.65.2
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe -m tests.browser_smoke
```

На macOS/Linux используйте `./.venv/bin/python` вместо `.\.venv\Scripts\python.exe`. На Linux для Chromium могут потребоваться системные библиотеки: `./.venv/bin/python -m playwright install --with-deps chromium`.

Тесты работают с временной базой и не меняют пользовательские данные. Последняя проверка: 13 автотестов и браузерный сценарий прошли на Windows / Python 3.15.

## Структура

- `app/` — API, схемы проверки данных, модели и работа с БД.
- `frontend/` — интерфейс, формы и запросы к API.
- `tests/` — проверки API и браузерных сценариев.
- [Контракт API](docs/API_CONTRACT.md) — поля, методы и форматы ответов.
- [Правила Git](docs/GIT_FLOW.md) — работа с ветками и ревью.

Приложение предназначено для локального запуска с общей базой. Авторизации и разделения данных по пользователям нет; публичное развёртывание не настроено.
