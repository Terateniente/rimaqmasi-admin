import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Lecciones } from '../academica/Lecciones';

vi.mock('../../services/leccionService', () => ({
  getLecciones: vi.fn(),
  getLeccionById: vi.fn(),
  createLeccion: vi.fn(),
  updateLeccion: vi.fn(),
  deleteLeccion: vi.fn(),
  toggleEstadoLeccion: vi.fn(),
  uploadAudioLeccion: vi.fn(),
  uploadDocumentoLeccion: vi.fn(),
}));

vi.mock('../../services/sesionService', () => ({
  getSesiones: vi.fn(),
}));

vi.mock('../../services/unidadService', () => ({
  getUnidads: vi.fn(),
}));

vi.mock('../../services/cursoService', () => ({
  getCursos: vi.fn(),
}));

vi.mock('../../services/idiomaService', () => ({
  getIdiomas: vi.fn(),
}));

vi.mock('../../services/userService', () => ({
  getUsuarios: vi.fn(),
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 1, nombres: 'Admin', rol: 'super_admin' },
  }),
}));

import { getLecciones } from '../../services/leccionService';
import { getSesiones } from '../../services/sesionService';
import { getUnidads } from '../../services/unidadService';
import { getCursos } from '../../services/cursoService';
import { getIdiomas } from '../../services/idiomaService';
import { getUsuarios } from '../../services/userService';

describe('Lecciones page - Icon preview & zoom lightbox', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    getLecciones.mockResolvedValue([
      {
        leccion_id: 1,
        titulo: 'Introducción al Quechua',
        descripcion: 'Conceptos básicos',
        url_icono: '/uploads/lecciones/quipu.png',
        color: '#B3262E',
        orden_clasificacion: 1,
        estado: 'activo',
        sesion_id: 10,
        xp_recompensa_base: 15,
      },
      {
        leccion_id: 2,
        titulo: 'Saludos y Despedidas',
        descripcion: 'Frases comunes',
        url_icono: '',
        color: '#1E40AF',
        orden_clasificacion: 2,
        estado: 'activo',
        sesion_id: 10,
        xp_recompensa_base: 10,
      },
    ]);

    getSesiones.mockResolvedValue([
      { sesion_id: 10, titulo: 'Sesión Inicial', unidad_id: 5, orden: 1 },
    ]);

    getUnidads.mockResolvedValue([
      { unidad_id: 5, titulo: 'Unidad 1', curso_id: 20, orden: 1 },
    ]);

    getCursos.mockResolvedValue([
      { curso_id: 20, titulo: 'Quechua Chanka', nivel: 'A1', idioma_origen_id: 1, idioma_destino_id: 2 },
    ]);

    getIdiomas.mockResolvedValue([
      { idioma_id: 1, nombre: 'Español' },
      { idioma_id: 2, nombre: 'Quechua' },
    ]);

    getUsuarios.mockResolvedValue([]);
  });

  it('muestra el botón con lupa/zoom para la lección con imagen y abre el lightbox al hacer clic', async () => {
    const user = userEvent.setup();
    render(<Lecciones />);

    expect(await screen.findByText('Introducción al Quechua')).toBeInTheDocument();

    const zoomBtn = screen.getByRole('button', { name: /ampliar imagen de introducción al quechua/i });
    expect(zoomBtn).toBeInTheDocument();
    expect(zoomBtn).toHaveClass('rq-thumb-zoom');

    // Click on the zoom button
    await user.click(zoomBtn);

    // The lightbox modal should appear with the image and title
    const lightboxModal = await screen.findByRole('dialog', { name: /introducción al quechua/i });
    expect(lightboxModal).toBeInTheDocument();

    // Close button
    const closeBtn = screen.getByRole('button', { name: /cerrar imagen ampliada/i });
    await user.click(closeBtn);

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /introducción al quechua/i })).not.toBeInTheDocument();
    });
  });

  it('no muestra botón de zoom cuando la lección no tiene imagen configurada', async () => {
    render(<Lecciones />);

    expect(await screen.findByText('Saludos y Despedidas')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /ampliar imagen de saludos y despedidas/i })
    ).not.toBeInTheDocument();
  });
});
