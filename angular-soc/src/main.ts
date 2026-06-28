import { bootstrapApplication }    from '@angular/platform-browser';
import { provideAnimations }       from '@angular/platform-browser/animations';
import { provideHttpClient,
         withInterceptors }        from '@angular/common/http';
import { provideRouter }           from '@angular/router';
import { AppComponent }            from './app/app.component';
import { routes }                  from './app/app.routes';
import { jwtInterceptor }          from './app/core/guards/jwt.interceptor';
import { errorInterceptor }        from './app/core/guards/error.interceptor';

bootstrapApplication(AppComponent, {
  providers: [
    provideAnimations(),
    provideHttpClient(withInterceptors([jwtInterceptor, errorInterceptor])),
    provideRouter(routes),
  ]
}).catch(err => console.error(err));
