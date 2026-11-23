import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RimaqSelect } from '../RimaqSelect';

const OPTIONS = [
  { value: '__all__', label: 'Todas las categorías' },
  { value: '1', label: 'Animales' },
  { value: '2', label: 'Números y cantidades' },
  { value: '3', label: 'Saludos y expresiones' },
];

describe('RimaqSelect', () => {
  it('renderiza el modo estándar sin buscador', () => {
    render(
      <RimaqSelect
        ariaLabel="Estado"
        value="activo"
        onValueChange={vi.fn()}
        options={[
          { value: 'activo', label: 'Activo' },
          { value: 'inactivo', label: 'Inactivo' },
        ]}
      />
    );

    const trigger = screen.getByRole('combobox', { name: 'Estado' });
    expect(trigger).toHaveTextContent('Activo');
  });

  it('abre con todas las opciones, filtra ignorando tildes, resalta coincidencias y selecciona con teclado', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <RimaqSelect
        ariaLabel="Filtrar por categoría"
        value="__all__"
        onValueChange={onValueChange}
        options={OPTIONS}
        searchable
        clearable
        clearValue="__all__"
        searchPlaceholder="Buscar categoría..."
        emptyText="No hay categorías coincidentes"
      />
    );

    const combobox = screen.getByRole('combobox', { name: 'Filtrar por categoría' });
    expect(combobox).toHaveValue('Todas las categorías');

    await user.click(combobox);
    const listbox = screen.getByRole('listbox', { name: 'Filtrar por categoría' });
    expect(within(listbox).getAllByRole('option')).toHaveLength(4);

    await user.type(combobox, 'numeros');
    const filteredOptions = within(listbox).getAllByRole('option');
    expect(filteredOptions).toHaveLength(1);
    expect(filteredOptions[0]).toHaveTextContent('Números y cantidades');
    const mark = filteredOptions[0].querySelector('mark.rq-select__match');
    expect(mark).toHaveTextContent('Números');

    await user.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('2');
  });

  it('navega con flechas, cierra con Escape, soporta estado vacío y botón restablecer', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { rerender } = render(
      <RimaqSelect
        ariaLabel="Filtrar por categoría"
        value="__all__"
        onValueChange={onValueChange}
        options={OPTIONS}
        searchable
        clearable
        clearValue="__all__"
        emptyText="No hay categorías coincidentes"
      />
    );

    const combobox = screen.getByRole('combobox', { name: 'Filtrar por categoría' });
    await user.click(combobox);

    await user.keyboard('{ArrowDown}{Enter}');
    expect(onValueChange).toHaveBeenCalledWith('1');

    // Reabrir y probar Escape
    await user.click(combobox);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    // Estado vacío y "Mostrar todas"
    await user.click(combobox);
    await user.type(combobox, 'zzzz');
    expect(screen.getByText('No hay categorías coincidentes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mostrar todas' }));
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(4);

    // Restablecer selección cuando hay un valor distinto de __all__
    rerender(
      <RimaqSelect
        ariaLabel="Filtrar por categoría"
        value="2"
        onValueChange={onValueChange}
        options={OPTIONS}
        searchable
        clearable
        clearValue="__all__"
      />
    );
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Restablecer selección' }));
    expect(onValueChange).toHaveBeenCalledWith('__all__');
  });
});
