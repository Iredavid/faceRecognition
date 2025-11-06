import { Component } from '@angular/core';

@Component({
  selector: 'app-home',
  imports: [],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
 title : string = 'Welcome to the Home Page';
 name = 'User';
arr=[1,2,3,4,5];

}
