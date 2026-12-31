<!-- Contoh T032: hanya 3 ikon yang diimpor dari @caicon/svelte. -->
<script>
  import { Bell, Home, Wallet } from '@caicon/svelte';
</script>

<main>
  <h1>CAIcon — contoh Svelte 5</h1>
  <ul>
    <li><Home size={32} color="#0ea5e9" /><span>Beranda</span></li>
    <li><Bell weight="bold" label="Notifikasi" /><span>Lonceng</span></li>
    <li><Wallet weight="solid" size={20} /><span>Dompet</span></li>
  </ul>
</main>
