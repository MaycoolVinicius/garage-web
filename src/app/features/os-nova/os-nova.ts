import { HttpErrorResponse } from '@angular/common/http';
import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { formatarTelefone } from '../../core/formatos';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { merge, startWith } from 'rxjs';
import { OrdemServicoRequest } from '../../core/models';
import { OsService } from '../../core/os.service';

function inteiro(controle: AbstractControl): ValidationErrors | null {
  const valor = controle.value;
  return valor === null || valor === '' || Number.isInteger(valor) ? null : { inteiro: true };
}
function semBranco(controle: AbstractControl): ValidationErrors | null {
  const valor = controle.value;
  return typeof valor === 'string' && valor.trim() === '' ? { branco: true } : null;
}

function criarPeca(fb: FormBuilder) {
  return fb.nonNullable.group({
    descricao: ['', [Validators.required, semBranco, Validators.maxLength(200)]],
    codigo: ['', [Validators.maxLength(40)]],
    quantidade: [1, [Validators.required, Validators.min(1)]],
    custoUnitario: [0, [Validators.required, Validators.min(0)]],
    valorUnitario: [0, [Validators.required, Validators.min(0)]],
    numeroNota: ['', [Validators.maxLength(30)]],
  });
}

function criarServico(fb: FormBuilder) {
  return fb.nonNullable.group({
    descricao: ['', [Validators.required, semBranco, Validators.maxLength(200)]],
    quantidade: [1, [Validators.required, Validators.min(1)]],
    valorUnitario: [0, [Validators.required, Validators.min(0)]],
  });
}

function emCentavos(valor: unknown): number {
  return Math.round((Number(valor) || 0) * 100);
}

@Component({
  selector: 'app-os-nova',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe],
  templateUrl: './os-nova.html',
  styleUrl: './os-nova.css',
})
export class OsNova {
  private fb = inject(FormBuilder);
  private osService = inject(OsService);
  private router = inject(Router);

  enviando = signal(false);
  erro = signal<string | null>(null);
  total = signal(0);
  custo = signal(0);
  lucro = signal(0);

  form = this.fb.nonNullable.group({
    nomeCliente: ['', [Validators.required, semBranco, Validators.maxLength(120)]],
    telefone: ['', [Validators.required, Validators.pattern(/^(?:\D*\d){10,11}\D*$/)]],
    placa: [
      '',
      [
        Validators.required,
        semBranco,
        Validators.pattern(/^\s*[A-Za-z]{3}-?\d[A-Za-z0-9]\d{2}\s*$/),
        Validators.maxLength(8),
      ],
    ],
    modelo: ['', [Validators.maxLength(80)]],
    km: this.fb.control<number | null>(null, [
      Validators.min(0),
      Validators.max(9_999_999),
      inteiro,
    ]),
    observacoes: ['', [Validators.maxLength(1000)]],
    pecas: new FormArray<ReturnType<typeof criarPeca>>([]),
    servicos: new FormArray([criarServico(this.fb)]),
  });

  constructor() {
    merge(this.pecas.valueChanges, this.servicos.valueChanges)
      .pipe(startWith(null), takeUntilDestroyed())
      .subscribe(() => this.recalcular());
  }

  get pecas() {
    return this.form.controls.pecas;
  }

  get servicos() {
    return this.form.controls.servicos;
  }

  get semItens(): boolean {
    return this.pecas.length + this.servicos.length === 0;
  }

  adicionarPeca(): void {
    this.pecas.push(criarPeca(this.fb));
  }

  removerPeca(indice: number): void {
    this.pecas.removeAt(indice);
  }

  adicionarServico(): void {
    this.servicos.push(criarServico(this.fb));
  }

  removerServico(indice: number): void {
    this.servicos.removeAt(indice);
  }

  salvar(): void {
    if (this.enviando()) return;
    if (this.form.invalid || this.semItens) {
      this.form.markAllAsTouched();
      return;
    }

    const valores = this.form.getRawValue();
    const requisicao: OrdemServicoRequest = {
      nomeCliente: valores.nomeCliente.trim().toUpperCase(),
      telefone: valores.telefone.trim(),
      placa: valores.placa.replace(/[^A-Za-z0-9]/g, '').toUpperCase(),
      modelo: valores.modelo.trim().toUpperCase() || null,
      km: valores.km,
      observacoes: valores.observacoes.trim() || null,
      pecas: valores.pecas.map((p) => ({
        descricao: p.descricao.trim().toUpperCase(),
        codigo: p.codigo.trim().toUpperCase() || null,
        quantidade: p.quantidade,
        custoUnitario: p.custoUnitario,
        valorUnitario: p.valorUnitario,
        numeroNota: p.numeroNota.trim() || null,
      })),
      servicos: valores.servicos.map((s) => ({
        descricao: s.descricao.trim().toUpperCase(),
        quantidade: s.quantidade,
        valorUnitario: s.valorUnitario,
      })),
    };

    this.enviando.set(true);
    this.erro.set(null);

    this.osService.criar(requisicao).subscribe({
      next: (os) => this.router.navigate(['/os', os.id]),
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        this.erro.set(
          e.status === 400
            ? 'O servidor recusou os dados. Confira os campos e tente de novo.'
            : 'Não foi possível salvar a OS. Tente novamente.',
        );
      },
    });
  }

  private recalcular(): void {
    const pecas = this.pecas.getRawValue();
    const servicos = this.servicos.getRawValue();

    let venda = 0;
    let custo = 0;

    for (const p of pecas) {
      const qtd = Number(p.quantidade) || 0;
      venda += emCentavos(p.valorUnitario) * qtd;
      custo += emCentavos(p.custoUnitario) * qtd;
    }
    for (const s of servicos) {
      venda += emCentavos(s.valorUnitario) * (Number(s.quantidade) || 0);
    }

    this.total.set(venda / 100);
    this.custo.set(custo / 100);
    this.lucro.set((venda - custo) / 100);
  }

  mascararTelefone(): void {
    const controle = this.form.controls.telefone;
    controle.setValue(formatarTelefone(controle.value), { emitEvent: false });
  }
}
