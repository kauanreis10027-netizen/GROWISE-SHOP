// Registro de modelos. Hoje: MODERN. Novos modelos entram aqui sem mudar dados nem rotas.
import { ModernTemplate, ModernShell } from './modern/ModernTemplate.jsx';

export const TEMPLATES = {
  modern: { id: 'modern', name: 'MODERN', Component: ModernTemplate, Shell: ModernShell },
};

export function getTemplate(id) {
  return TEMPLATES[id] || TEMPLATES.modern;
}
