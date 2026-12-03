import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AccessibilityProvider,
  useAccessibility,
} from '../context/AccessibilityContext';

function Consumidor() {
  const { contraste, tamanoTexto, cursor, set, restablecer } = useAccessibility();
  return (
    <div>
      <span data-testid="contraste">{contraste}</span>
      <span data-testid="texto">{tamanoTexto}</span>
      <span data-testid="cursor">{cursor}</span>
      <button onClick={() => set({ contraste: 'alto', tamanoTexto: 'grande', cursor: 'grande' })}>
        cambiar
      </button>
      <button onClick={restablecer}>restablecer</button>
    </div>
  );
}

describe('AccessibilityContext', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-contraste');
    document.documentElement.removeAttribute('data-texto');
    document.documentElement.removeAttribute('data-cursor');
  });

  it('aplica los valores por defecto y los refleja en el documento', () => {
    render(
      <AccessibilityProvider>
        <Consumidor />
      </AccessibilityProvider>,
    );

    expect(screen.getByTestId('contraste')).toHaveTextContent('normal');
    expect(document.documentElement.dataset.contraste).toBe('normal');
    expect(document.documentElement.dataset.texto).toBe('normal');
    expect(document.documentElement.dataset.cursor).toBe('estandar');
    expect(JSON.parse(localStorage.getItem('portal-a11y-prefs'))).toEqual({
      contraste: 'normal',
      tamanoTexto: 'normal',
      cursor: 'estandar',
    });
  });

  it('actualiza preferencias, atributos data-* y localStorage', async () => {
    const user = userEvent.setup();
    render(
      <AccessibilityProvider>
        <Consumidor />
      </AccessibilityProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'cambiar' }));

    expect(screen.getByTestId('contraste')).toHaveTextContent('alto');
    expect(document.documentElement.dataset.contraste).toBe('alto');
    expect(document.documentElement.dataset.texto).toBe('grande');
    expect(document.documentElement.dataset.cursor).toBe('grande');
    expect(JSON.parse(localStorage.getItem('portal-a11y-prefs'))).toMatchObject({
      contraste: 'alto',
      tamanoTexto: 'grande',
      cursor: 'grande',
    });
  });

  it('restablece los valores por defecto', async () => {
    const user = userEvent.setup();
    render(
      <AccessibilityProvider>
        <Consumidor />
      </AccessibilityProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'cambiar' }));
    await user.click(screen.getByRole('button', { name: 'restablecer' }));

    expect(screen.getByTestId('contraste')).toHaveTextContent('normal');
    expect(screen.getByTestId('texto')).toHaveTextContent('normal');
    expect(document.documentElement.dataset.contraste).toBe('normal');
  });

  it('recupera preferencias guardadas y descarta valores inválidos', () => {
    localStorage.setItem(
      'portal-a11y-prefs',
      JSON.stringify({ contraste: 'oscuro', tamanoTexto: 'invalido', cursor: 'grande' }),
    );

    render(
      <AccessibilityProvider>
        <Consumidor />
      </AccessibilityProvider>,
    );

    expect(screen.getByTestId('contraste')).toHaveTextContent('oscuro');
    expect(screen.getByTestId('texto')).toHaveTextContent('normal');
    expect(screen.getByTestId('cursor')).toHaveTextContent('grande');
  });

  it('ignora un JSON corrupto en localStorage', () => {
    localStorage.setItem('portal-a11y-prefs', '{no es json');

    render(
      <AccessibilityProvider>
        <Consumidor />
      </AccessibilityProvider>,
    );

    expect(screen.getByTestId('contraste')).toHaveTextContent('normal');
  });

  it('lanza un error si el hook se usa fuera del proveedor', () => {
    const silencio = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Huerfano() {
      useAccessibility();
      return null;
    }

    expect(() => render(<Huerfano />)).toThrow(/AccessibilityProvider/);
    silencio.mockRestore();
  });
});
