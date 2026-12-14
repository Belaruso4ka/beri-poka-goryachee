import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Testing Library дописывает компоненты в общий document.body; после каждого теста его нужно очищать
afterEach(cleanup);

// jsdom не умеет открывать <dialog> как модальное окно (showModal и close не реализованы).
// Для тестов хватает простой замены: атрибут open и событие close, как в браузере
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
