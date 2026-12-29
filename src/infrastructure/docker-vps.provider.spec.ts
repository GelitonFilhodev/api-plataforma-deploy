import type Docker from 'dockerode';
import { DockerVpsProvider } from './docker-vps.provider.js';
import { parseDockerLogs } from './docker-logs.js';
import { loadInfrastructureConfig } from './infrastructure.config.js';

const dockerError = (statusCode: number) =>
  Object.assign(new Error(`docker ${statusCode}`), { statusCode });

const frame = (type: number, text: string) => {
  const body = Buffer.from(text);
  const header = Buffer.alloc(8);
  header[0] = type;
  header.writeUInt32BE(body.length, 4);
  return Buffer.concat([header, body]);
};

const input = {
  appId: 1,
  appName: 'loja',
  deploymentId: 7,
  imageTag: 'ghcr.io/terabits/loja:abc1234',
  containerPort: 8080,
  env: { NODE_ENV: 'production', DB_URL: 'mysql://u:p=1@db' },
};

function setup(env: NodeJS.ProcessEnv = {}) {
  const container = {
    id: 'novo',
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    logs: vi.fn().mockResolvedValue(frame(2, 'erro fatal\n')),
    inspect: vi.fn().mockResolvedValue({
      State: { Running: true, Restarting: false, ExitCode: 0 },
      RestartCount: 0,
    }),
  };
  const image = { inspect: vi.fn().mockResolvedValue({}) };
  const network = { inspect: vi.fn().mockResolvedValue({}) };
  const docker = {
    getImage: vi.fn(() => image),
    getNetwork: vi.fn(() => network),
    getContainer: vi.fn((_id: string) => container),
    createContainer: vi.fn().mockResolvedValue(container),
    createNetwork: vi.fn().mockResolvedValue({}),
    listContainers: vi.fn().mockResolvedValue([]),
    pull: vi.fn().mockResolvedValue({}),
    modem: {
      followProgress: vi.fn((_stream, done: (e: Error | null) => void) =>
        done(null),
      ),
    },
  };
  const config = loadInfrastructureConfig({ DEPLOY_STABLE_MS: '1', ...env });
  const provider = new DockerVpsProvider(docker as unknown as Docker, config);
  return { provider, docker, container, image, network };
}

describe('DockerVpsProvider', () => {
  it('cria o container com variáveis, limites, reinício, rede e rota do Traefik', async () => {
    const { provider, docker, container } = setup({
      BASE_DOMAIN: 'terabits.dev',
    });

    const result = await provider.deploy(input);

    const options = docker.createContainer.mock.calls[0][0];
    expect(options).toMatchObject({
      name: 'terabits-loja-7',
      Image: input.imageTag,
      Env: ['NODE_ENV=production', 'DB_URL=mysql://u:p=1@db'],
      HostConfig: {
        NetworkMode: 'terabits-proxy-net',
        RestartPolicy: { Name: 'unless-stopped' },
        Memory: 512 * 1024 * 1024,
        NanoCpus: 500_000_000,
      },
    });
    expect(options.Labels).toMatchObject({
      'terabits.app': 'loja',
      'traefik.http.routers.terabits-loja.rule': 'Host(`loja.terabits.dev`)',
      'traefik.http.routers.terabits-loja.entrypoints': 'websecure',
      'traefik.http.routers.terabits-loja.tls.certresolver': 'letsencrypt',
      'traefik.http.services.terabits-loja.loadbalancer.server.port': '8080',
    });
    expect(container.start).toHaveBeenCalled();
    expect(result.containerId).toBe('novo');
    expect(result.logs).toContain('https://loja.terabits.dev');
    expect(result.logs).not.toContain('mysql://');
  });

  it('cria rota só HTTP, sem labels de TLS, no entrypoint web', async () => {
    const { provider, docker } = setup({ TRAEFIK_ENTRYPOINT: 'web' });

    const result = await provider.deploy(input);

    const labels: Record<string, string> =
      docker.createContainer.mock.calls[0][0].Labels;
    expect(labels['traefik.http.routers.terabits-loja.entrypoints']).toBe(
      'web',
    );
    expect(Object.keys(labels).filter((key) => key.includes('.tls'))).toEqual(
      [],
    );
    expect(result.logs).toContain('http://loja.localhost');
  });

  it('usa a imagem local quando ela existe', async () => {
    const { provider, docker } = setup();
    await provider.deploy(input);
    expect(docker.pull).not.toHaveBeenCalled();
  });

  it.each([
    ['ghcr.io/terabits/loja:abc', true],
    ['nginx:alpine', false],
  ])(
    'baixa %s com credenciais do GHCR: %s',
    async (imageTag, authenticated) => {
      const { provider, docker, image } = setup({
        GHCR_USERNAME: 'user',
        GHCR_TOKEN: 'token',
      });
      image.inspect.mockRejectedValue(dockerError(404));

      await provider.deploy({ ...input, imageTag });

      expect('authconfig' in docker.pull.mock.calls[0][1]).toBe(authenticated);
    },
  );

  it('cria a rede compartilhada quando ela não existe', async () => {
    const { provider, docker, network } = setup();
    network.inspect.mockRejectedValue(dockerError(404));
    await provider.deploy(input);
    expect(docker.createNetwork).toHaveBeenCalledWith({
      Name: 'terabits-proxy-net',
    });
  });

  it('remove o container novo e informa os logs quando ele cai ao iniciar', async () => {
    const { provider, docker, container } = setup();
    container.inspect.mockResolvedValue({
      State: { Running: false, Restarting: false, ExitCode: 1 },
      RestartCount: 0,
    });
    container.remove
      .mockRejectedValueOnce(dockerError(404))
      .mockResolvedValue(undefined);

    await expect(provider.deploy(input)).rejects.toThrow(
      /código 1[\s\S]*erro fatal/,
    );

    expect(container.remove).toHaveBeenCalledTimes(2);
    expect(docker.listContainers).not.toHaveBeenCalled(); // a versão antiga não é tocada
  });

  it('falha quando o healthcheck não passa', async () => {
    const { provider, container } = setup();
    container.inspect.mockResolvedValue({
      State: {
        Running: true,
        Restarting: false,
        Health: { Status: 'unhealthy' },
      },
      RestartCount: 0,
    });
    await expect(provider.deploy(input)).rejects.toThrow('healthcheck');
  });

  it.each(['Loja', 'loja`)', '-loja', 'loja.x', 'a'.repeat(64)])(
    'recusa o nome inválido %s',
    async (appName) => {
      const { provider, docker } = setup();
      await expect(provider.deploy({ ...input, appName })).rejects.toThrow(
        'inválido',
      );
      expect(docker.createContainer).not.toHaveBeenCalled();
    },
  );

  it('remove as versões antigas e mantém a atual', async () => {
    const { provider, docker, container } = setup();
    docker.listContainers.mockResolvedValue([
      { Id: 'novo', Created: 2 },
      { Id: 'antigo', Created: 1 },
    ]);
    container.stop.mockRejectedValue(dockerError(304)); // já estava parado

    await provider.stopPreviousContainers('loja', 'novo');

    expect(docker.getContainer.mock.calls).toEqual([['antigo']]);
    expect(container.remove).toHaveBeenCalledTimes(1);
  });

  it('não esconde erros inesperados do Docker', async () => {
    const { provider, docker, container } = setup();
    docker.listContainers.mockResolvedValue([{ Id: 'novo', Created: 1 }]);
    container.stop.mockRejectedValue(dockerError(500));
    await expect(provider.stopAndRemove('loja')).rejects.toThrow('docker 500');
  });

  it('lê os logs do container em execução mais recente', async () => {
    const { provider, docker } = setup();
    docker.listContainers.mockResolvedValue([
      { Id: 'antigo', Created: 1, State: 'running' },
      { Id: 'caido', Created: 3, State: 'exited' },
      { Id: 'atual', Created: 2, State: 'running' },
    ]);
    expect(await provider.getLogs('loja', 10)).toEqual(['erro fatal']);
    expect(docker.getContainer).toHaveBeenCalledWith('atual');
  });

  it('informa o estado real dos containers (running, stopped ou null)', async () => {
    const { provider, docker } = setup();
    expect(await provider.getContainerState('loja')).toBeNull();

    docker.listContainers.mockResolvedValue([
      { Id: 'antigo', Created: 1, State: 'exited' },
    ]);
    expect(await provider.getContainerState('loja')).toBe('stopped');

    docker.listContainers.mockResolvedValue([
      { Id: 'antigo', Created: 1, State: 'exited' },
      { Id: 'atual', Created: 2, State: 'running' },
    ]);
    expect(await provider.getContainerState('loja')).toBe('running');
  });

  it('responde 404 quando a aplicação não tem container', async () => {
    const { provider } = setup();
    await expect(provider.getLogs('loja', 10)).rejects.toMatchObject({
      status: 404,
    });
    await expect(provider.streamLogs('loja', 10)).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('parseDockerLogs', () => {
  it('junta stdout e stderr, inclusive com caractere dividido entre blocos', () => {
    const word = Buffer.from('ação\n');
    const raw = Buffer.concat([frame(1, 'início\n'), frame(2, 'falha\n')]);
    const split = [word.subarray(0, 2), word.subarray(2)].map((part) => {
      const header = Buffer.alloc(8);
      header[0] = 1;
      header.writeUInt32BE(part.length, 4);
      return Buffer.concat([header, part]);
    });
    expect(parseDockerLogs(Buffer.concat([raw, ...split]))).toEqual([
      'início',
      'falha',
      'ação',
    ]);
  });
});

describe('loadInfrastructureConfig', () => {
  it.each(['abc', '0', '-1'])('recusa o limite de memória %s', (value) => {
    expect(() =>
      loadInfrastructureConfig({ CONTAINER_MEMORY_MB: value }),
    ).toThrow('CONTAINER_MEMORY_MB');
  });
});
