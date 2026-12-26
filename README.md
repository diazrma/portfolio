# Rodrigo Cardoso · Portfólio

Portfólio pessoal com um DeLorean em 3D. O carro acompanha a rolagem da página e, na seção
Viagem, leva para datas reais da minha carreira no GitHub.

**Online:** https://diazrma.github.io/portfolio/

## Rodando localmente

```bash
python3 -m http.server 8000
```

Depois abra http://localhost:8000. O 3D não carrega abrindo o `index.html` direto do disco.

## Alterando

- Textos e projetos: `index.html`
- Paradas da viagem: objeto `EP` em `src/main.js`
- Skills: `src/skills.js`
- Depois de mexer em `src/`, rode `./construir.sh` para gerar o `app.js`

## Créditos

- Modelo "DeLorean DMC-12" de [JandroS](https://sketchfab.com/3d-models/delorean-dmc-12-7001f739fe594314b5a3081163577139), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com peças adicionadas
- Cenários: [Poly Haven](https://polyhaven.com)
- 3D: [three.js](https://threejs.org)

Homenagem de fã, sem ligação com os donos do filme.
