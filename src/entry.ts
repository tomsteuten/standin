// Picks which game to open: the first-person one, or (?dollhouse) the dollhouse kitchen test.
import './style.css';

if (new URLSearchParams(location.search).has('dollhouse')) void import('./doll/main');
else void import('./main');
