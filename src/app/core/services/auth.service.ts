import { Injectable, signal } from '@angular/core';

const SESSION_KEY = 'menuCoffeeAuth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // La contraseña del admin — cámbiala a la que desees
  private readonly ADMIN_PASSWORD = 'CafeMenu2026$';

  private _isAuthenticated = signal<boolean>(this.checkSession());

  readonly isAuthenticated = this._isAuthenticated.asReadonly();

  login(password: string): boolean {
    if (password === this.ADMIN_PASSWORD) {
      sessionStorage.setItem(SESSION_KEY, 'true');
      this._isAuthenticated.set(true);
      return true;
    }
    return false;
  }

  logout(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this._isAuthenticated.set(false);
  }

  private checkSession(): boolean {
    return sessionStorage.getItem(SESSION_KEY) === 'true';
  }
}
