import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, exhaustMap, filter, map, of, take, timer } from 'rxjs';
import { AuthService } from '../../core/auth.service';

type EstadoServidor = 'verificando' | 'acordando' | 'pronto';

const STATUS_SERVIDOR_DORMINDO = [0, 502, 503, 504];

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private http = inject(HttpClient);

  carregando = signal(false);
  erro = signal<string | null>(null);
  servidor = signal<EstadoServidor>('verificando');

  form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    senha: ['', Validators.required],
  });

  constructor() {
    this.acordarServidor();
  }

  entrar(): void {
    if (this.form.invalid || this.carregando() || this.servidor() !== 'pronto') return;

    this.carregando.set(true);
    this.erro.set(null);
    const { username, senha } = this.form.getRawValue();

    this.auth.login(username.trim(), senha).subscribe({
      next: () => this.router.navigate(['/os']),
      error: (e: HttpErrorResponse) => {
        this.carregando.set(false);
        if (e.status === 401) {
          this.erro.set('Usuário ou senha inválidos.');
        } else if (STATUS_SERVIDOR_DORMINDO.includes(e.status)) {
          this.servidor.set('acordando');
          this.acordarServidor();
          this.erro.set(
            'O servidor estava dormindo (a demonstração gratuita dorme quando fica parada). Aguarde o aviso sumir e tente de novo.',
          );
        } else {
          this.erro.set('Não foi possível conectar ao servidor. Tente novamente em instantes.');
        }
      },
    });
  }

  private acordarServidor(): void {
    // só mostra o aviso se a resposta demorar: servidor acordado responde em milissegundos
    timer(3000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (this.servidor() === 'verificando') this.servidor.set('acordando');
      });

    // tenta a cada 5 s; exhaustMap ignora as batidas enquanto uma chamada ainda está pendente
    timer(0, 5000)
      .pipe(
        exhaustMap(() =>
          this.http.get('/api/os', { observe: 'response' }).pipe(
            map(() => true),
            catchError((e: HttpErrorResponse) => of(!STATUS_SERVIDOR_DORMINDO.includes(e.status))),
          ),
        ),
        filter((acordado) => acordado),
        take(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.servidor.set('pronto'));

    // válvula de segurança: depois de 3 minutos libera o botão de qualquer jeito
    timer(180_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.servidor.set('pronto'));
  }
}
