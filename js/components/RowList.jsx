import { useLayoutEffect, useRef } from 'preact/hooks';
import { useKeepInView } from './useKeepInView.js';
import { KEY } from '../nav.js';
import Model from '../model.js';

const ENTRY = {
    title: { maxLength: Model.TITLE_MAX_LENGTH, placeholder: 'DIRIGERA' },
    location: { maxLength: 80, placeholder: 'City, country (optional)' },
    address: { maxLength: 15, placeholder: '192.0.2.10' }
};

// Text input for the TV keyboard. OK/Done saves, Back/Cancel or losing focus discards.
function TextEntry({ field, initial, onFinish }) {
    const input = useRef(null);
    const finished = useRef(false);

    const finish = commit => {
        if (finished.current) return;
        finished.current = true;
        onFinish(field, commit, input.current ? input.current.value.trim() : '');
    };

    useLayoutEffect(() => {
        // focus immediately so the TV keyboard opens without a frame's delay
        input.current.value = initial;
        input.current.focus();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps -- the initial text is set once, when the entry opens

    const onKeyDown = event => {
        const code = event.keyCode;
        const save = code === KEY.ENTER || code === KEY.IME_DONE;
        const cancel = code === KEY.BACK || code === KEY.ESC || code === KEY.IME_CANCEL;
        if (!save && !cancel) return;
        event.preventDefault();
        event.stopPropagation();
        finish(save);
    };

    return (
        <input
            id="entry"
            type="text"
            ref={input}
            maxLength={ENTRY[field].maxLength}
            placeholder={ENTRY[field].placeholder}
            onKeyDown={onKeyDown}
            onBlur={() => finish(false)}
        />
    );
}

function Row({ row, focused, editing, initialValue, onClick, onFinishEdit }) {
    const element = useKeepInView(focused, { alignToTop: false, when: !editing });

    const hasSwitch = typeof row.toggle === 'boolean';
    const className =
        'row' +
        (focused ? ' focused' : '') +
        (row.busy ? ' busy' : row.disabled ? ' disabled' : '') +
        (hasSwitch ? ' has-switch' : '') +
        (row.value ? ' has-value' : '');
    return (
        <div
            ref={element}
            class={className}
            role="button"
            aria-pressed={hasSwitch ? row.toggle : undefined}
            aria-label={row.value ? row.title + ': ' + row.value + '. OK to change.' : undefined}
            onClick={event => {
                if (event.target.tagName !== 'INPUT') onClick();
            }}
        >
            {row.opens ? (
                <span class="row-chevron" aria-hidden="true">
                    ›
                </span>
            ) : null}
            <span class="title">{row.title}</span>
            {row.detail ? <span class="detail">{row.detail}</span> : null}
            {hasSwitch ? (
                <span class={'switch row-switch' + (row.toggle ? ' on' : '')} aria-hidden="true">
                    <span class="switch-label">{row.toggle ? 'On' : 'Off'}</span>
                    <span class="knob" />
                </span>
            ) : null}
            {row.value ? (
                <span class="row-value" aria-hidden="true">
                    {row.value}
                </span>
            ) : null}
            {editing ? <TextEntry field={row.id} initial={initialValue} onFinish={onFinishEdit} /> : null}
        </div>
    );
}

export function RowList({ rows, focusedIndex, editing, settings, onClickRow, onFinishEdit }) {
    return (
        <div class="rows">
            {rows.map((row, index) => [
                row.section && (index === 0 || rows[index - 1].section !== row.section) ? (
                    <h2 key={'section-' + row.section} class="row-section">
                        {row.section}
                    </h2>
                ) : null,
                <Row
                    key={row.key}
                    row={row}
                    focused={index === focusedIndex}
                    editing={editing === row.id}
                    initialValue={
                        row.id === 'location'
                            ? settings.location
                            : row.id === 'title'
                              ? settings.title
                              : settings.address
                    }
                    onClick={() => onClickRow(row, index)}
                    onFinishEdit={onFinishEdit}
                />
            ])}
        </div>
    );
}
