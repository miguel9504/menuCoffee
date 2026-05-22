import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  password = signal('');
  error = signal('');
  isLoading = signal(false);

  onSubmit(): void {
    this.error.set('');
    this.isLoading.set(true);

    // Simular un pequeño retardo para UX
    setTimeout(() => {
      const value = this.password();
      if (this.authService.login(value)) {
        this.router.navigate(['/admin']);
      } else {
        this.error.set('Contraseña incorrecta');
        this.isLoading.set(false);
      }
    }, 600);
  }

  goBack(): void {
    this.router.navigate(['/']);
  }
}
