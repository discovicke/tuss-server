import { Component, input } from '@angular/core';


@Component({ selector: 'icon-folder', template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 3.5C1 3.22386 1.22386 3 1.5 3H5.29289L6.14645 3.85355C6.24021 3.94732 6.36739 4 6.5 4H13.5C13.7761 4 14 4.22386 14 4.5V12.5C14 12.7761 13.7761 13 13.5 13H1.5C1.22386 13 1 12.7761 1 12.5V3.5ZM1.5 2C0.671573 2 0 2.67157 0 3.5V12.5C0 13.3284 0.671573 14 1.5 14H13.5C14.3284 14 15 13.3284 15 12.5V4.5C15 3.67157 14.3284 3 13.5 3H6.70711L5.85355 2.14645C5.75979 2.05268 5.63261 2 5.5 2H1.5Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"></path></svg>` })
export class FolderIconComponent { size = input(15); }

@Component({ selector: 'icon-folder-open', template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 3.5C1 3.22386 1.22386 3 1.5 3H5.29289L6.14645 3.85355C6.24021 3.94732 6.36739 4 6.5 4H13.5C13.7761 4 14 4.22386 14 4.5V6H1V3.5ZM0 3.5C0 2.67157 0.671573 2 1.5 2H5.5C5.63261 2 5.75979 2.05268 5.85355 2.14645L6.70711 3H13.5C14.3284 3 15 3.67157 15 4.5V12.5C15 13.3284 14.3284 14 13.5 14H1.5C0.671573 14 0 13.3284 0 12.5V3.5Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"></path></svg>` })
export class FolderOpenIconComponent { size = input(15); }

