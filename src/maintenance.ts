// Keep this independent of Angular and the API so maintenance works during backend upgrades.
async function maintenanceEnabled(): Promise<boolean> {
  try {
    const response = await fetch(new URL('maintenance.json', document.baseURI), {
      cache: 'no-store',
      headers: { 'ngsw-bypass': 'true' },
      signal: AbortSignal.timeout(3000),
    });
    return response.ok && (await response.json())?.enabled === true;
  } catch {
    // Missing configuration or an offline PWA must not lock visitors out.
    return false;
  }
}

export async function startUnlessMaintenance(
  bootstrap: () => Promise<unknown>,
  redirect = () => location.replace(new URL('maintenance.html', document.baseURI)),
) {
  if (await maintenanceEnabled()) {
    redirect();
    return;
  }

  await bootstrap();
  const check = async () => {
    if (document.hidden || !(await maintenanceEnabled())) return;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
    redirect();
  };
  const timer = setInterval(check, 60_000);
  document.addEventListener('visibilitychange', check);
}
