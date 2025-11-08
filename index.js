// index.js

const core = require('@actions/core');
const github = require('@actions/github');
const axios = require('axios');

async function run() {
  try {
    // 1. Obtener las entradas del action.yml
    const token = core.getInput('github-token', { required: true });
    const n8nWebhook = core.getInput('n8n-webhook-url', { required: true });

    // 2. Verificar el evento (nos aseguramos de que sea un PR)
    const context = github.context;
    if (context.eventName !== 'pull_request') {
      core.setFailed('Esta acción solo funciona en eventos pull_request.');
      return;
    }

    // 3. Inicializar el cliente de GitHub (Octokit)
    const octokit = github.getOctokit(token);
    const prNumber = context.payload.pull_request.number;
    const { owner, repo } = context.repo;

    // 4. Obtener el "diff" del PR (el código cambiado)
    // El 'diff' es lo que enviaremos a la IA
    const { data: diff } = await octokit.rest.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
      mediaType: {
        format: 'diff', // ¡Queremos el formato .diff!
      },
    });

    // 5. Preparar el payload para n8n
    const payload = {
      pr_number: prNumber,
      repo_owner: owner,
      repo_name: repo,
      code_diff: diff,
      github_token: token // Enviamos el token para que n8n pueda comentar
    };

    // 6. Disparar el webhook a n8n (Asíncrono)
    // Usamos 'axios' para hacer la llamada HTTP
    await axios.post(n8nWebhook, payload);

    core.info('✅ Specter-CodeGuard-AI ha enviado el PR a n8n para análisis.');

    // IMPORTANTE: La acción termina aquí (tarda 1 segundo)
    // El resto del trabajo (llamar al LLM, comentar) lo hace n8n
    // Esto es lo que nos da la ventaja de velocidad (DX).

  } catch (error) {
    core.setFailed(error.message);
  }
}

run();