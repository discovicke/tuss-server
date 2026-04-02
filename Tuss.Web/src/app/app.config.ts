import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideIcons, provideNgIconsConfig } from '@ng-icons/core';
import {
  radixFile, radixUpload, radixDownload, radixTrash, radixClock, radixReload,
  radixCross1, radixChevronRight, radixChevronDown, radixPlus, radixHome,
  radixDotFilled, radixCircle, radixImage, radixVideo, radixCode, radixText,
  radixArchive, radixEyeOpen, radixDotsHorizontal, radixScissors,
  radixCheckCircled, radixInfoCircled, radixBell, radixCrossCircled,
  radixStar, radixStarFilled, radixDesktop, radixMagnifyingGlass,
} from '@ng-icons/radix-icons';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(),
    provideNgIconsConfig({ size: '15px' }),
    provideIcons({
      radixFile, radixUpload, radixDownload, radixTrash, radixClock, radixReload,
      radixCross1, radixChevronRight, radixChevronDown, radixPlus, radixHome,
      radixDotFilled, radixCircle, radixImage, radixVideo, radixCode, radixText,
      radixArchive, radixEyeOpen, radixDotsHorizontal, radixScissors,
      radixCheckCircled, radixInfoCircled, radixBell, radixCrossCircled,
      radixStar, radixStarFilled, radixDesktop, radixMagnifyingGlass,
    }),
  ]
};
