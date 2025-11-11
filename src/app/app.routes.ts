import { Routes } from '@angular/router';
import { FaceRegComponent } from './face-reg/face-reg.component';
import { HomeComponent } from './home/home.component';
import { FaceVerifyComponent } from './face-verify/face-verify.component';

export const routes: Routes = [
    {
        path: '',
        component: FaceRegComponent,
    },
    {
        path: 'face',
        component: FaceRegComponent,
    },
    {
        path: 'home',
        component: HomeComponent,
    },
    {
        path: 'faceReg',
        component: FaceVerifyComponent,
    },

];
