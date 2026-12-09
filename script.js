// Скрипт для выделения ячеек в таблицах (БЕЗ сохранения в localStorage)

// Глобальная функция логирования - обновляет шторку вместо консоли
window.logSelectedGroups = function() {
    const bottomInput = document.getElementById('bottom-input');
    if (!bottomInput) return;
    
    const globalValue = bottomInput.value.trim();
    if (globalValue === '') return;

    // Находим все выделенные заголовки групп (полностью выделенные группы)
    const selectedHeaders = document.querySelectorAll('.group-header-centered.selected');
    // Находим все выделенные отдельные ячейки
    const selectedCells = document.querySelectorAll('.cell-selectable.selected');

    // Если нет ни выделенных групп, ни выделенных ячеек - нечего выводить
    if (selectedHeaders.length === 0 && selectedCells.length === 0) return;

    const outputBlocks = [];

    // РЕЖИМ 3: Выделены ТОЛЬКО отдельные ячейки (нет полностью выделенных групп)
    if (selectedHeaders.length === 0 && selectedCells.length > 0) {
        const lines = [];
        let first = true;
        
        selectedCells.forEach(cell => {
            const cellText = cell.textContent.trim();
            if (first) {
                lines.push('/' + cellText);
                first = false;
            } else {
                lines.push(cellText);
            }
        });

        const num = parseFloat(globalValue);
        const sign = num >= 0 ? '+' : '';
        lines.push(''); // Пустая строка перед "В общем"
        lines.push(`В общем ${sign}${globalValue}`);

        outputBlocks.push(lines.join('\n'));
    }
    // РЕЖИМЫ 1 и 2: Есть полностью выделенные группы
    else if (selectedHeaders.length > 0) {
        // Проверяем, есть ли хотя бы одно индивидуальное значение у групп
        let hasIndividualValue = false;
        const groupValues = []; // массив объектов: { groupName, value, hasIndividual, cells }

        selectedHeaders.forEach(header => {
            const groupName = header.dataset.groupName;
            const groupData = window.allGroupsMap?.get(groupName);
            if (!groupData) return;

            const groupInput = header.querySelector('.group-value-input');
            let groupValue = globalValue;
            let hasIndividual = false;
            
            if (groupInput && groupInput.value.trim() !== '') {
                groupValue = groupInput.value.trim();
                hasIndividual = true;
                hasIndividualValue = true;
            }

            groupValues.push({ groupName, value: groupValue, hasIndividual, cells: groupData.cells });
        });

        if (hasIndividualValue) {
            // РЕЖИМ 2: Есть индивидуальные значения - каждый блок отдельно
            groupValues.forEach(({ value, cells }) => {
                const lines = [];
                let first = true;
                
                cells.forEach(cell => {
                    const cellText = cell.textContent.trim();
                    if (first) {
                        lines.push('/' + cellText);
                        first = false;
                    } else {
                        lines.push(cellText);
                    }
                });

                const num = parseFloat(value);
                const sign = num >= 0 ? '+' : '';
                lines.push(`В общем ${sign}${value}`); // БЕЗ пустой строки перед "В общем"

                outputBlocks.push(lines.join('\n'));
            });
        } else {
            // РЕЖИМ 1: Только глобальное значение - все группы в один блок
            const lines = [];
            let firstGroup = true;
            
            groupValues.forEach(({ cells }, groupIndex) => {
                if (!firstGroup) {
                    lines.push(''); // Пустая строка между группами
                }
                firstGroup = false;
                
                let firstCell = true;
                cells.forEach(cell => {
                    const cellText = cell.textContent.trim();
                    if (firstCell) {
                        // "/" ТОЛЬКО у самой первой ячейки всего вывода
                        if (groupIndex === 0) {
                            lines.push('/' + cellText);
                        } else {
                            lines.push(cellText);
                        }
                        firstCell = false;
                    } else {
                        lines.push(cellText);
                    }
                });
            });

            const num = parseFloat(globalValue);
            const sign = num >= 0 ? '+' : '';
            lines.push(''); // Пустая строка перед "В общем"
            lines.push(`В общем ${sign}${globalValue}`);

            outputBlocks.push(lines.join('\n'));
        }
    }

    // Формируем итоговый текст
    const resultText = outputBlocks.join('\n\n') + '\n\nИнтервал 30 секунд';
    
    // Обновляем шторку (полностью заменяем текст)
    updateSheet(resultText);
    
    // Дублируем в консоль для отладки
    console.log(resultText);
};

function updateSheet(text) {
    const textarea = document.getElementById('result-textarea');
    const overlay = document.getElementById('sheet-overlay');
    const sheet = document.getElementById('result-sheet');
    
    if (!textarea || !overlay || !sheet) return;
    
    // Полностью заменяем текст
    textarea.value = text;
    
    // Показываем шторку если была скрыта
    if (!overlay.classList.contains('open')) {
        overlay.classList.add('open');
        sheet.classList.add('open');
    }
    
    // Сбрасываем кнопку копирования
    resetCopyButton();
}

function resetCopyButton() {
    const copyBtn = document.getElementById('copy-btn');
    if (copyBtn) {
        copyBtn.textContent = 'Скопировать';
        copyBtn.classList.remove('copied');
    }
}

function copyToClipboard() {
    const textarea = document.getElementById('result-textarea');
    const copyBtn = document.getElementById('copy-btn');
    
    if (!textarea || !textarea.value) return;
    
    navigator.clipboard.writeText(textarea.value).then(() => {
        if (copyBtn) {
            copyBtn.textContent = 'Скопировано!';
            copyBtn.classList.add('copied');
            setTimeout(() => {
                copyBtn.textContent = 'Скопировать';
                copyBtn.classList.remove('copied');
            }, 2000);
        }
    }).catch(err => {
        console.error('Ошибка копирования:', err);
        // Fallback для старых браузеров
        textarea.select();
        try {
            document.execCommand('copy');
            if (copyBtn) {
                copyBtn.textContent = 'Скопировано!';
                setTimeout(() => copyBtn.textContent = 'Скопировать', 2000);
            }
        } catch (e) {
            alert('Не удалось скопировать. Попробуйте выделить текст вручную.');
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const tables = document.querySelectorAll('.data-table');

    // Глобальная карта всех групп: groupName -> { cells: Set<cellElement>, table: tableElement }
    window.allGroupsMap = new Map();

    tables.forEach(table => {
        // Строим карту групп для этой таблицы
        const groupMap = buildGroupMap(table);
        
        // Добавляем в глобальную карту
        groupMap.forEach((cells, groupName) => {
            window.allGroupsMap.set(groupName, { cells, table });
        });

        // Находим заголовки групп
        const groupHeaders = table.querySelectorAll('.group-header-centered');
        groupHeaders.forEach(header => {
            setupGroupHeader(header, groupMap);
        });

        // Обычные ячейки данных
        const selectableCells = table.querySelectorAll('.cell-selectable');
        selectableCells.forEach(cell => {
            setupDataCell(cell, groupMap);
        });

        // Наблюдатель для aria-pressed
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                    const el = mutation.target;
                    if (el.classList.contains('cell-selectable') || el.classList.contains('group-header-centered')) {
                        el.setAttribute('aria-pressed', el.classList.contains('selected'));
                    }
                }
            });
        });

        selectableCells.forEach(cell => observer.observe(cell, { attributes: true }));
        groupHeaders.forEach(header => observer.observe(header, { attributes: true }));
    });

    // Глобальная кнопка очистки
    const clearBtn = document.getElementById('clear-selection');
    clearBtn.addEventListener('click', () => {
        document.querySelectorAll('.cell-selectable, .group-header-centered').forEach(el => el.classList.remove('selected'));
        document.querySelectorAll('.group-input-wrapper').forEach(w => w.remove());
        // Скрываем шторку при очистке
        const overlay = document.getElementById('sheet-overlay');
        const sheet = document.getElementById('result-sheet');
        if (overlay) overlay.classList.remove('open');
        if (sheet) sheet.classList.remove('open');
    });

    // Кнопки быстрого ввода (25, 50, 75, 100) - для ГЛОБАЛЬНОГО поля
    const quickButtons = document.querySelectorAll('.quick-btn');
    const bottomInput = document.getElementById('bottom-input');
    quickButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const value = btn.dataset.value;
            bottomInput.value = value;
            bottomInput.dispatchEvent(new Event('input', { bubbles: true }));
            updateSignButton();
            window.logSelectedGroups();
        });
    });

    // Кнопка смены знака (+/-) для ГЛОБАЛЬНОГО поля
    const signToggle = document.getElementById('sign-toggle');
    signToggle.addEventListener('click', () => {
        const currentValue = bottomInput.value;
        if (currentValue !== '' && currentValue !== '-') {
            const num = parseFloat(currentValue);
            if (!isNaN(num)) {
                bottomInput.value = (-num).toString();
                bottomInput.dispatchEvent(new Event('input', { bubbles: true }));
                updateSignButton();
                window.logSelectedGroups(); // Обновляем шторку при смене знака
            }
        }
    });

    // Обновление вида кнопки знака при изменении ГЛОБАЛЬНОГО инпута
    bottomInput.addEventListener('input', updateSignButton);
    bottomInput.addEventListener('change', window.logSelectedGroups);

    function updateSignButton() {
        const value = bottomInput.value;
        if (value.startsWith('-')) {
            signToggle.classList.add('negative');
            signToggle.querySelector('.sign-icon').textContent = '∓';
        } else {
            signToggle.classList.remove('negative');
            signToggle.querySelector('.sign-icon').textContent = '±';
        }
    }

    // Шторка - закрытие по оверлею
    const overlay = document.getElementById('sheet-overlay');
    const sheetClose = document.getElementById('sheet-close');
    const copyBtn = document.getElementById('copy-btn');
    
    if (overlay) {
        overlay.addEventListener('click', () => {
            overlay.classList.remove('open');
            const sheet = document.getElementById('result-sheet');
            if (sheet) sheet.classList.remove('open');
        });
    }
    
    if (sheetClose) {
        sheetClose.addEventListener('click', () => {
            if (overlay) overlay.classList.remove('open');
            const sheet = document.getElementById('result-sheet');
            if (sheet) sheet.classList.remove('open');
        });
    }
    
    if (copyBtn) {
        copyBtn.addEventListener('click', copyToClipboard);
    }

    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.cell-selectable, .group-header-centered').forEach(el => el.classList.remove('selected'));
            document.querySelectorAll('.group-input-wrapper').forEach(w => w.remove());
            // Также закрываем шторку
            if (overlay) overlay.classList.remove('open');
            const sheet = document.getElementById('result-sheet');
            if (sheet) sheet.classList.remove('open');
        }
        if (e.ctrlKey && e.key === 'a') {
            e.preventDefault();
            document.querySelectorAll('.cell-selectable').forEach(cell => cell.classList.add('selected'));
            document.querySelectorAll('.group-header-centered').forEach(header => {
                const table = header.closest('.data-table');
                const groupMap = buildGroupMap(table);
                updateGroupInput(header, groupMap);
            });
        }
    });
});

/**
 * Строит карту групп: groupName -> Set<cellElement> (только .cell-selectable)
 */
function buildGroupMap(table) {
    const groupMap = new Map();
    const rows = table.querySelectorAll('tbody tr');

    let currentLeftGroup = null;
    let currentRightGroup = null;

    rows.forEach(row => {
        const cells = row.querySelectorAll('td');
        if (cells.length === 0) return;

        const firstCell = cells[0];
        if (firstCell.classList.contains('group-header-centered')) {
            currentLeftGroup = firstCell.textContent.trim();
            if (cells[1]?.classList.contains('group-header-centered')) {
                currentRightGroup = cells[1].textContent.trim();
            }
            return;
        }

        if (cells.length >= 2) {
            const leftCell = cells[0];
            const rightCell = cells[1];

            if (leftCell.classList.contains('cell-selectable') && currentLeftGroup) {
                if (!groupMap.has(currentLeftGroup)) groupMap.set(currentLeftGroup, new Set());
                groupMap.get(currentLeftGroup).add(leftCell);
            }
            if (rightCell.classList.contains('cell-selectable') && currentRightGroup) {
                if (!groupMap.has(currentRightGroup)) groupMap.set(currentRightGroup, new Set());
                groupMap.get(currentRightGroup).add(rightCell);
            }
        }
    });

    return groupMap;
}

/**
 * Настройка заголовка группы
 */
function setupGroupHeader(header, groupMap) {
    header.style.cursor = 'pointer';
    header.addEventListener('click', (e) => {
        e.stopPropagation();
        const groupName = header.dataset.groupName || header.textContent.trim();
        if (groupMap.has(groupName)) {
            const groupCells = groupMap.get(groupName);
            const allSelected = Array.from(groupCells).every(c => c.classList.contains('selected'));
            groupCells.forEach(c => c.classList.toggle('selected', !allSelected));
            updateGroupInput(header, groupMap);
        }
    });

    header.setAttribute('tabindex', '0');
    header.setAttribute('role', 'button');
    header.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            header.click();
        }
    });

    header.dataset.groupName = header.textContent.trim();
}

/**
 * Настройка ячейки данных
 */
function setupDataCell(cell, groupMap) {
    cell.addEventListener('click', (e) => {
        e.stopPropagation();
        cell.classList.toggle('selected');
        const groupName = cell.dataset.group;
        if (groupName) {
            const header = findGroupHeader(cell.closest('.data-table'), groupName);
            if (header) updateGroupInput(header, groupMap);
        }
    });

    cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            cell.click();
        }
    });

    cell.setAttribute('tabindex', '0');
    cell.setAttribute('role', 'button');
    cell.setAttribute('aria-pressed', 'false');
}

/**
 * Найти заголовок группы по имени
 */
function findGroupHeader(table, groupName) {
    const headers = table.querySelectorAll('.group-header-centered');
    for (const header of headers) {
        if (header.dataset.groupName === groupName) return header;
    }
    return null;
}

/**
 * Обновить инпут группы: показать/скрыть в зависимости от выделения
 */
function updateGroupInput(header, groupMap) {
    const groupName = header.dataset.groupName;
    if (!groupName || !groupMap.has(groupName)) return;

    const groupCells = groupMap.get(groupName);
    const allSelected = Array.from(groupCells).every(c => c.classList.contains('selected'));

    header.classList.toggle('selected', allSelected);

    const oldWrapper = header.querySelector('.group-input-wrapper');
    if (oldWrapper) oldWrapper.remove();

    if (allSelected) {
        const wrapper = document.createElement('span');
        wrapper.className = 'group-input-wrapper';
        wrapper.innerHTML = ' <input type="number" class="group-value-input" placeholder="значение" min="-999999" max="999999" step="0.01" />';

        const input = wrapper.querySelector('input');
        input.addEventListener('click', (e) => e.stopPropagation());
        input.addEventListener('keydown', (e) => e.stopPropagation());
        // Логируем при изменении группового инпута
        input.addEventListener('change', window.logSelectedGroups);

        header.appendChild(wrapper);
        setTimeout(() => input.focus(), 0);
    }
}