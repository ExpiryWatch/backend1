import { request, openForm, editProduct, openDeleteDialog } from './stock-form.js';

const list = document.querySelector('.products__list');
const count = document.querySelector('.products__count');
const pageError = document.querySelector('#stock-page-error');
const retryButton = document.querySelector('#stock-retry');
const loadingMessage = document.querySelector('#stock-loading');
const emptyStock = document.querySelector('#empty-stock');
const emptySearch = document.querySelector('#empty-search');
const search = document.querySelector('.products__search');
const status = document.querySelector('.products__filter');
const category = document.querySelector('.products__category');
const location = document.querySelector('.products__location');
const sort = document.querySelector('.products__sort');
const order = document.querySelector('.products__order');
let generation = 0;

function referenceOptions(select, values) {
    const selected = select.value;
    select.replaceChildren(select.options[0]);
    for (const value of values) select.add(new Option(value.name, value.id));
    if (Array.from(select.options).some(option => option.value === selected)) {
        select.value = selected;
    }
}

function createProductCard(item, locations) {
    const template = document.querySelector('#product-template');
    const card = template.content.firstElementChild.cloneNode(true);

    const statuses = {
        fresh: { code: 'good', label: 'Годен' },
        expiring_soon: { code: 'soon', label: 'Скоро истекает' },
        expired: { code: 'expired', label: 'Просрочено' },
        no_date: { code: 'none', label: 'Срок не указан' },
    };

    const status = statuses[item.status] ?? statuses.no_date;

    card.dataset.id = item.id;
    card.dataset.status = status.code;
    card.dataset.category = item.category_id ?? '';
    card.dataset.location = item.storage_location_id ?? '';

    card.querySelector('h3').textContent = item.name;

    card.querySelector('.product-card__quantity').textContent =
        `${item.quantity} ${item.unit ?? ''}`.trim();

    card.querySelector('.product-card__location').textContent =
        locations.get(item.storage_location_id) ?? 'Место хранения не указано';

    const dateElement = card.querySelector('.product-card__date');

    if (item.expiry_date) {
        const time = dateElement.querySelector('time');
        time.dateTime = item.expiry_date;
        time.textContent = item.expiry_date.split('-').reverse().join('.');
    } else {
        dateElement.textContent = 'Срок не указан';
    }

    const badge = card.querySelector('.product-card__status');
    badge.textContent = status.label;
    badge.classList.add(`product-card__status--${status.code}`);

    const editButton = card.querySelector('.product-card__edit');

    editButton.addEventListener('click', () => {
        editProduct(item.id, editButton);
    });

    card.querySelector('.product-card__delete').addEventListener('click', () => {
        openDeleteDialog(item);
    });

    return card;
}

async function loadProducts() {
    const current = ++generation;
    const params = new URLSearchParams({ q: search.value.trim(), sort: sort.value, order: order.value });
    for (const [name, select] of [['status', status], ['category_id', category], ['storage_location_id', location]]) {
        if (select.value !== 'all') params.set(name, select.value);
    }
    document.querySelector('.products').dataset.state = 'loading';
    list.setAttribute('aria-busy', 'true');
    loadingMessage.hidden = false;
    retryButton.hidden = true;
    retryButton.disabled = true;
    pageError.textContent = '';
    try {
        const [products, stats, categories, locations] = await Promise.all([
            request('/inventory/?' + params), request('/stats/'),
            request('/categories/'), request('/storage-locations/')
        ]);
        if (current !== generation) return;
        referenceOptions(category, categories);
        referenceOptions(location, locations);
        if (!document.querySelector("#stock-panel").open) referenceOptions(document.querySelector('[name="category_id"]'), categories);
        if (!document.querySelector("#stock-panel").open) referenceOptions(document.querySelector('[name="storage_location_id"]'), locations);
        const locationNames = new Map(locations.map(item => [item.id, item.name]));
        list.replaceChildren(...products.map(product => createProductCard(product, locationNames)));
        const cards = list.querySelectorAll('.product-card');
        addProductIcons(cards);
        addProductDetailsIcons(cards);
        addProductActionIcons(cards);
        renderProductTable();
        document.querySelector('.products').dataset.state = 'ready';
        for (const value of document.querySelectorAll('[data-stat]')) {
            value.textContent = stats[value.dataset.stat];
        }
        count.textContent = `${products.length} из ${stats.total}`;
        emptyStock.hidden = stats.total > 0;
        emptySearch.hidden = stats.total === 0 || products.length > 0;
        document.querySelectorAll('#stock-add, #stock-add-empty').forEach(button => { button.disabled = false; });
    } catch (error) {
        if (current !== generation) return;
        document.querySelector('.products').dataset.state = 'error';
        pageError.textContent = error instanceof TypeError
            ? 'Не удалось связаться с сервером. Проверьте запуск приложения и повторите действие.'
            : error.message;
        count.textContent = 'Не удалось обновить список';
        retryButton.hidden = false;
        emptyStock.hidden = true;
        emptySearch.hidden = true;
    } finally {
        if (current === generation) {
            list.setAttribute('aria-busy', 'false');
            loadingMessage.hidden = true;
            retryButton.disabled = false;
        }
    }
}

for (const button of document.querySelectorAll('#stock-add, #stock-add-empty')) {
    button.disabled = true;
    if (button.id !== 'stock-add') button.addEventListener('click', () => openForm());
}
let searchTimer;
search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    ++generation;
    searchTimer = setTimeout(loadProducts, 300);
});
retryButton.addEventListener('click', loadProducts);
for (const select of [status, category, location, sort, order]) {
    select.addEventListener('change', loadProducts);
}
document.addEventListener('stocks-changed', loadProducts);
window.addEventListener('focus', loadProducts);
// Обновляем рассчитанные сервером статусы, если страница открыта при смене дня.
setInterval(() => { if (!document.hidden) loadProducts(); }, 60000);
function renderProductTable() {
    const tableBody = document.querySelector('#products-table-body');
    const cards = document.querySelectorAll('.products__list .product-card');

    tableBody.replaceChildren();

    for (const card of cards) {
        if (card.hidden) {
            continue;
        }

        const row = document.createElement('tr');

        const selectors = [
            'h3',
            '.product-card__quantity',
            '.product-card__location',
            '.product-card__date',
        ];

        for (const selector of selectors) {
            const cell = document.createElement('td');
            cell.textContent = card.querySelector(selector)?.textContent.trim() ?? '';
            if (selector === 'h3') {
                const icon = card.querySelector('.product-icon');

                if (icon) {
                    const name = document.createElement('span');
                    name.textContent = cell.textContent;

                    const content = document.createElement('div');
                    content.className = 'products__table-name';
                    content.append(icon.cloneNode(true), name);

                    cell.replaceChildren(content);
                }
            }

            if (selector === '.product-card__location') {
                const icon = card.querySelector(
                    '.product-card__location .product-detail-icon'
                );

                if (icon) {
                    const text = document.createElement('span');
                    text.textContent = cell.textContent;

                    const content = document.createElement('div');
                    content.className = 'products__table-location';
                    content.append(icon.cloneNode(true), text);

                    cell.replaceChildren(content);
                }
            }
            row.append(cell);
        }

        const statusCell = document.createElement('td');
        const badge = card.querySelector('.product-card__status');
        statusCell.append(badge.cloneNode(true));
        row.append(statusCell);

        const actionsCell = document.createElement('td');
        const actions = document.createElement('div');
        actions.className = 'product-card__actions';

        const cardButtons = card.querySelectorAll('.product-card__actions button');

        for (const cardButton of cardButtons) {
            const button = cardButton.cloneNode(true);
            const isDelete = button.classList.contains('product-card__delete');
            const label = isDelete ? 'Удалить' : 'Редактировать';

            button.setAttribute('aria-label', label);
            button.title = label;
            button.classList.add('products__action');

            button.innerHTML = isDelete
                ? `<svg width="18" height="18" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" stroke-width="1.5"
                        stroke-linecap="round" stroke-linejoin="round"
                        aria-hidden="true">
                       <path d="M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17"></path>
                   </svg>`
                : `<svg width="18" height="18" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" stroke-width="1.5"
                        stroke-linecap="round" stroke-linejoin="round"
                        aria-hidden="true">
                       <path d="M16 3L21 8L8 21H3V16L16 3ZM13 6L18 11"></path>
                   </svg>`;

            button.addEventListener('click', () => {
                if (isDelete) {
                    cardButton.click();
                } else {
                    editProduct(card.dataset.id, button);
                }
            });

            actions.append(button);
        }

        actionsCell.append(actions);
        row.append(actionsCell);

        tableBody.append(row);
    }
}

const viewButtons = document.querySelectorAll('[data-view]');
const tableWrap = document.querySelector('.products__table-wrap');

for (const button of viewButtons) {
    button.addEventListener('click', () => {
        const showTable = button.dataset.view === 'table';

        list.hidden = showTable;
        tableWrap.hidden = !showTable;

        for (const viewButton of viewButtons) {
            viewButton.setAttribute(
                'aria-pressed',
                String(viewButton === button)
            );
        }
    });
}

function addProductIcons(cards) {
    const icons = {
        'молоко': 'milk',
        'йогурт': 'yogurt',
        'хлеб': 'bread',
        'рис': 'rice',
        'яблоки': 'apple',
        'авокадо': 'avocado',
        'соль': 'salt',
    };

    for (const card of cards) {
        if (card.querySelector('.product-icon')) {
            continue;
        }

        const name = card.querySelector('h3').textContent.trim().toLowerCase();
        const iconId = icons[name] ?? 'package';

        const icon = document.createElement('span');
        icon.className = `product-icon product-icon--${iconId}`;
        icon.setAttribute('aria-hidden', 'true');

        icon.innerHTML = `
            <svg viewBox="0 0 24 24">
                <use href="./icons.svg#${iconId}"></use>
            </svg>
        `;

        const heading = card.firstElementChild;
        heading.classList.add('product-card__heading');
        heading.prepend(icon);
    }
}

function addProductDetailsIcons(cards) {
    for (const card of cards) {
        const location = card.querySelector('.product-card__location');
        const locationText = location.textContent.trim().toLowerCase();

        let locationIcon = 'package';

        if (locationText.includes('холодильник')) {
            locationIcon = 'snowflake';
        } else if (locationText.includes('шкаф')) {
            locationIcon = 'cupboard';
        }

        const details = [
            { selector: '.product-card__location', iconId: locationIcon },
            { selector: '.product-card__date', iconId: 'calendar' },
        ];

        for (const detail of details) {
            const element = card.querySelector(detail.selector);

            if (element.querySelector('.product-detail-icon')) {
                continue;
            }

            const text = document.createElement('span');
            text.append(...element.childNodes);
                if (detail.selector == '.product-card__date') {
                    const time = text.querySelector('time');

                    if (time) {
                        text.replaceChildren(time);
                    }
                }

            const icon = document.createElement('span');
            icon.className = 'product-detail-icon';
            icon.setAttribute('aria-hidden', 'true');

            icon.innerHTML = `
                <svg viewBox="0 0 24 24">
                    <use href="./icons.svg#${detail.iconId}"></use>
                </svg>
            `;

            element.classList.add('product-card__detail');
            element.append(icon, text);
        }
    }
}

function addProductActionIcons(cards) {
    for (const card of cards) {
        const buttons = card.querySelectorAll('.product-card__actions button');

        for (const button of buttons) {
            if (button.querySelector('svg')) {
                continue;
            }

            const isDelete = button.classList.contains('product-card__delete');
            const iconId = isDelete ? 'trash' : 'edit';
            const label = isDelete ? 'Удалить' : 'Редактировать';

            button.setAttribute('aria-label', label);
            button.title = label;

            button.innerHTML = `
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <use href="./icons.svg#${iconId}"></use>
                </svg>
            `;
        }
    }
}

const filtersToggle = document.querySelector('.products__filters-toggle');
const extraFilters = document.querySelector('#extra-filters');

filtersToggle.addEventListener('click', () => {
    const shouldOpen = extraFilters.hidden;

    extraFilters.hidden = !shouldOpen;

    filtersToggle.setAttribute(
        'aria-expanded',
        String(shouldOpen)
    );
});


document.querySelector('#reset-filters').addEventListener('click', () => {
    clearTimeout(searchTimer);
    search.value = '';
    for (const select of [status, category, location]) select.value = 'all';
    sort.value = 'name';
    order.value = 'asc';
    loadProducts();
    search.focus();
});
loadProducts();
