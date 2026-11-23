import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { matchesSearch, normalizeForSearch } from '../utils/searchUtils';
import './RimaqSelect.css';

const renderHighlightedLabel = (label, query) => {
  const text = String(label ?? '');
  const normQuery = normalizeForSearch(query).trim();
  if (!normQuery) return text;

  let normText = '';
  const indexMap = [];
  for (let i = 0; i < text.length; i += 1) {
    const normChar = normalizeForSearch(text[i]);
    for (let k = 0; k < normChar.length; k += 1) {
      normText += normChar[k];
      indexMap.push(i);
    }
  }

  const matchPos = normText.indexOf(normQuery);
  if (matchPos === -1) return text;

  const start = indexMap[matchPos];
  let end = indexMap[matchPos + normQuery.length - 1] + 1;
  while (end < text.length && /[\u0300-\u036f]/.test(text[end])) {
    end += 1;
  }

  return (
    <>
      {text.slice(0, start)}
      <mark className="rq-select__match">{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
};

const SearchableSelect = ({
  value,
  onValueChange,
  options = [],
  placeholder,
  disabled = false,
  ariaLabel,
  className = '',
  style = {},
  searchPlaceholder = 'Escribir para buscar...',
  emptyText = 'No se encontraron opciones',
  clearable = false,
  clearValue = '__all__',
}) => {
  const listboxId = useId();
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const popoverRef = useRef(null);
  const optionRefs = useRef([]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [popoverStyle, setPopoverStyle] = useState({
    position: 'fixed',
    top: 0,
    left: 0,
    width: 220,
    maxHeight: 280,
  });

  const normalizedValue = value != null ? String(value) : '';
  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === normalizedValue) || null,
    [options, normalizedValue]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim();
    return q ? options.filter((opt) => matchesSearch(opt.label, q)) : options;
  }, [options, query]);

  const updatePosition = () => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const viewportH = window.innerHeight || 768;
    const viewportW = window.innerWidth || 1024;
    const padding = 12;
    const gap = 6;
    const availableBelow = viewportH - rect.bottom - padding;
    const availableAbove = rect.top - padding;
    const placeAbove = availableBelow < 220 && availableAbove > availableBelow;
    const maxHeight = Math.max(140, Math.min(320, placeAbove ? availableAbove - gap : availableBelow - gap));
    const width = Math.max(rect.width, 180);
    const maxLeft = Math.max(padding, viewportW - width - padding);
    const left = Math.min(Math.max(padding, rect.left), maxLeft);

    setPopoverStyle({
      position: 'fixed',
      left,
      width: Math.min(width, viewportW - padding * 2),
      maxHeight,
      ...(placeAbove
        ? { bottom: viewportH - rect.top + gap, top: 'auto' }
        : { top: rect.bottom + gap, bottom: 'auto' }),
    });
  };

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();

    const handleReposition = () => updatePosition();
    const handleOutsideMouseDown = (event) => {
      if (rootRef.current?.contains(event.target) || popoverRef.current?.contains(event.target)) {
        return;
      }
      setOpen(false);
      setQuery('');
      setActiveIndex(-1);
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handleOutsideMouseDown);

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [open, activeIndex]);

  const getInitialActiveIndex = () => {
    const selectedIdx = options.findIndex((opt) => String(opt.value) === normalizedValue);
    if (selectedIdx >= 0) return selectedIdx;
    return options.length > 0 ? 0 : -1;
  };

  const openMenu = () => {
    if (disabled) return;
    setQuery('');
    setActiveIndex(getInitialActiveIndex());
    setOpen(true);
    updatePosition();
  };

  const closeMenu = () => {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
  };

  const selectOption = (option) => {
    onValueChange?.(String(option.value));
    closeMenu();
    inputRef.current?.focus();
  };

  const handleInputChange = (event) => {
    const nextQuery = event.target.value;
    setQuery(nextQuery);
    if (!open) {
      setOpen(true);
      updatePosition();
    }
    const trimmed = nextQuery.trim();
    const nextMatches = trimmed
      ? options.filter((opt) => matchesSearch(opt.label, trimmed))
      : options;
    if (!nextMatches.length) {
      setActiveIndex(-1);
    } else if (trimmed) {
      setActiveIndex(0);
    } else {
      const selectedIdx = nextMatches.findIndex((opt) => String(opt.value) === normalizedValue);
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
    }
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      if (filteredOptions.length) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      if (filteredOptions.length) {
        setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
      }
      return;
    }

    if (event.key === 'Home' && open && filteredOptions.length) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }

    if (event.key === 'End' && open && filteredOptions.length) {
      event.preventDefault();
      setActiveIndex(filteredOptions.length - 1);
      return;
    }

    if (event.key === 'Enter') {
      if (!open) {
        event.preventDefault();
        openMenu();
        return;
      }
      if (filteredOptions.length) {
        event.preventDefault();
        const safeIndex = activeIndex >= 0 && activeIndex < filteredOptions.length ? activeIndex : 0;
        const target = filteredOptions[safeIndex];
        if (target) selectOption(target);
      }
      return;
    }

    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }

    if (event.key === 'Tab' && open) {
      closeMenu();
    }
  };

  const hasClearableValue = clearable && normalizedValue !== '' && normalizedValue !== String(clearValue);
  const showClear = !disabled && (Boolean(open && query) || hasClearableValue);
  const activeOptionId = open && activeIndex >= 0 && filteredOptions[activeIndex]
    ? `${listboxId}-opt-${activeIndex}`
    : undefined;

  const trimmedQuery = query.trim();
  const countLabel = trimmedQuery
    ? `${filteredOptions.length} de ${options.length} ${filteredOptions.length === 1 ? 'coincidencia' : 'coincidencias'}`
    : `${options.length} ${options.length === 1 ? 'opción' : 'opciones'}`;

  const popoverNode = open && typeof document !== 'undefined'
    ? createPortal(
      <div
        ref={popoverRef}
        className="rq-select__content rq-combobox__popover"
        style={popoverStyle}
      >
        <div className="rq-combobox__meta">{countLabel}</div>
        {filteredOptions.length > 0 ? (
          <div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="rq-combobox__list"
          >
            {filteredOptions.map((option, idx) => {
              const optVal = String(option.value);
              const isSelected = optVal === normalizedValue;
              const isActive = idx === activeIndex;
              return (
                <div
                  key={optVal}
                  ref={(el) => { optionRefs.current[idx] = el; }}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  data-highlighted={isActive ? '' : undefined}
                  data-state={isSelected ? 'checked' : 'unchecked'}
                  className="rq-select__item"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectOption(option)}
                >
                  <span className="rq-select__item-label">
                    {renderHighlightedLabel(option.label, query)}
                  </span>
                  {isSelected && (
                    <span className="rq-select__indicator" aria-hidden="true">
                      <Check size={15} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rq-combobox__empty">
            <span>{emptyText}</span>
            {trimmedQuery && (
              <button
                type="button"
                className="rq-combobox__reset"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQuery('');
                  setActiveIndex(getInitialActiveIndex());
                  inputRef.current?.focus();
                }}
              >
                Mostrar todas
              </button>
            )}
          </div>
        )}
      </div>,
      document.body
    )
    : null;

  return (
    <div
      ref={rootRef}
      className={`rq-combobox rq-combobox--searchable${open ? ' rq-combobox--open' : ''}${className ? ` ${className}` : ''}`}
      data-state={open ? 'open' : 'closed'}
      data-disabled={disabled ? '' : undefined}
      style={style}
    >
      <Search size={15} className="rq-combobox__search-icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open && filteredOptions.length > 0 ? listboxId : undefined}
        aria-activedescendant={activeOptionId}
        aria-label={ariaLabel}
        disabled={disabled}
        value={open ? query : (selectedOption?.label ?? '')}
        placeholder={open ? (searchPlaceholder || selectedOption?.label || placeholder || 'Escribir para buscar...') : (placeholder || searchPlaceholder)}
        onChange={handleInputChange}
        onClick={() => {
          if (!open) openMenu();
        }}
        onKeyDown={handleKeyDown}
        className="rq-combobox__input"
        autoComplete="off"
      />
      <div className="rq-combobox__actions">
        {showClear && (
          <button
            type="button"
            className="rq-combobox__clear"
            aria-label={open && query ? 'Limpiar búsqueda' : 'Restablecer selección'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open && query) {
                setQuery('');
                setActiveIndex(getInitialActiveIndex());
                inputRef.current?.focus();
              } else if (hasClearableValue) {
                onValueChange?.(String(clearValue));
                setQuery('');
                inputRef.current?.focus();
              }
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          className="rq-combobox__toggle"
          aria-label={open ? 'Cerrar lista de opciones' : 'Abrir lista de opciones'}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (open) {
              closeMenu();
            } else {
              openMenu();
              inputRef.current?.focus();
            }
          }}
        >
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
      {popoverNode}
    </div>
  );
};

export const RimaqSelect = ({
  value,
  onValueChange,
  options = [],
  placeholder,
  disabled = false,
  ariaLabel,
  className = '',
  style = {},
  searchable = false,
  searchPlaceholder = 'Escribir para buscar...',
  emptyText = 'No se encontraron opciones',
  clearable = false,
  clearValue = '__all__',
}) => {
  if (searchable) {
    return (
      <SearchableSelect
        value={value}
        onValueChange={onValueChange}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        ariaLabel={ariaLabel}
        className={className}
        style={style}
        searchPlaceholder={searchPlaceholder}
        emptyText={emptyText}
        clearable={clearable}
        clearValue={clearValue}
      />
    );
  }

  return (
    <Select.Root value={value ? String(value) : undefined} onValueChange={onValueChange} disabled={disabled}>
      <Select.Trigger className={`rq-select__trigger ${className}`} style={style} aria-label={ariaLabel}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon className="rq-select__chevron"><ChevronDown size={16} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="rq-select__content" position="popper" sideOffset={6} collisionPadding={12}>
          <Select.Viewport className="rq-select__viewport">
            {options.map((option) => (
              <Select.Item className="rq-select__item" key={String(option.value)} value={String(option.value)}>
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator className="rq-select__indicator"><Check size={15} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
};
