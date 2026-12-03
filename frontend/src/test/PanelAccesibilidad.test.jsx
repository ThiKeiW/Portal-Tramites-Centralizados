import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import PanelAccesibilidad from '../components/PanelAccesibilidad';

function montar(onCerrar = vi.fn()) {
  const utilidades = render(
    <AccessibilityProvider>
      <PanelAccesibilidad onCerrar={onCerrar} />
    </AccessibilityProvider>,
  );
  return { ...utilidades, onCerrar };
}

describe('PanelAccesibilidad', () => {
  it('muestra el diálogo con sus tres grupos y el foco en cerrar', () => {
    montar();

    expect(screen.getByRole('dialog', { name: 'Menú de accesibilidad' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Tamaño de texto' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Contrastes' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Cursor' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar menú de accesibilidad' })).toHaveFocus();
  });

  it('aplica el tamaño de texto elegido y marca la opción', async () => {
    const user = userEvent.setup();
    montar();

    const grupo = screen.getByRole('region', { name: 'Tamaño de texto' });
    const grande = within(grupo).getByRole('button', { name: 'Grande' });

    expect(grande).toHaveAttribute('aria-pressed', 'false');
    await user.click(grande);

    expect(grande).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.texto).toBe('grande');
    expect(within(grupo).getByText('Grande', { selector: '.valor-actual' })).toBeInTheDocument();
  });

  it('aplica contraste y cursor', async () => {
    const user = userEvent.setup();
    montar();

    await user.click(
      within(screen.getByRole('region', { name: 'Contrastes' })).getByRole('button', { name: 'Alto' }),
    );
    await user.click(
      within(screen.getByRole('region', { name: 'Cursor' })).getByRole('button', { name: 'Grande' }),
    );

    expect(document.documentElement.dataset.contraste).toBe('alto');
    expect(document.documentElement.dataset.cursor).toBe('grande');
  });

  it('restablece todas las preferencias', async () => {
    const user = userEvent.setup();
    montar();

    await user.click(
      within(screen.getByRole('region', { name: 'Contrastes' })).getByRole('button', { name: 'Oscuro' }),
    );
    await user.click(screen.getByRole('button', { name: 'Restablecer valores' }));

    expect(document.documentElement.dataset.contraste).toBe('normal');
    expect(
      within(screen.getByRole('region', { name: 'Contrastes' })).getByRole('button', { name: 'Normal' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('cierra con Escape', () => {
    const { onCerrar } = montar();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('cierra al pulsar el velo pero no al pulsar dentro del diálogo', () => {
    const { onCerrar, container } = montar();

    fireEvent.click(screen.getByRole('dialog', { name: 'Menú de accesibilidad' }));
    expect(onCerrar).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector('.velo'));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
