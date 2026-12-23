import os,shutil
base=open('base.html',encoding='utf8').read()
V={'celular':{'MODO':'celular','TIT':'Estática: protótipo de celular',
 'BUSCA':'Jogo de luta 3D em arena aberta para celular, com analógico virtual na esquerda e botões de ataque, pulo, dash, defesa e especial na direita. Seis lutadores cyberpunk de fone de ouvido e oito arenas clandestinas, com um modo em que os golpes seguem a batida da música. Luta de anime em estilo cel shading, contra o computador.',
 'IMPORTA':'','NOMES':'','SKILLS':'',
 'EXTRAMENU':'<div class="linha"><button class="sec" id="girar">Jogar deitado</button><button class="sec bSom">Som ligado</button></div>',
 'CONTROLES':open('toque.html',encoding='utf8').read(),
 'AJUDA':'<dt>Atacar</dt><dd>toque em sequência para o combo</dd><dt>Dash</dt><dd>sem direção ou para a frente, persegue o rival</dd><dt>Dash apanhando</dt><dd>Estática: some e volta nas costas dele (gasta 35 de mana)</dd><dt>Skills</dt><dd>gastam mana: 25 e 40</dd><dt>Defesa</dt><dd>apertar bem na hora do golpe apara e atordoa</dd><dt>Especial</dt><dd>só com a mana cheia</dd><dt>Modo Ritmo</dt><dd>segure a mana cheia por 6 segundos. Aí o som do seu lutador some da música e quem toca é você: ataque quando o anel fechar no rival. Fora do tempo não tira vida</dd><dt>Câmera</dt><dd>arraste no meio da tela</dd>'},
'pc':{'MODO':'pc','TIT':'Estática: protótipo de PC',
 'BUSCA':'Jogo de luta 3D em arena aberta para computador, com teclado e mouse, sombras e câmera presa no rival. Seis lutadores cyberpunk de fone de ouvido e oito arenas clandestinas, com um modo em que os golpes seguem a batida da música. Luta de anime em estilo cel shading, contra o computador.',
 'IMPORTA':"import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';\nimport { RenderPass } from 'three/addons/postprocessing/RenderPass.js';\nimport { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';\nimport { OutputPass } from 'three/addons/postprocessing/OutputPass.js';",'NOMES':', EffectComposer, RenderPass, UnrealBloomPass, OutputPass','SKILLS':'<div id="skills"><div data-sk><kbd>1</kbd><em></em><small></small></div><div data-sk><kbd>2</kbd><em></em><small></small></div><div id="bEspecial"><kbd>E</kbd><em>Especial</em><small>100</small></div></div>',
 'EXTRAMENU':'<div class="linha"><button class="sec bSom">Som ligado</button></div>',
 'CONTROLES':'',
 'AJUDA':'<dt>W A S D</dt><dd>correr</dd><dt>Clique ou J</dt><dd>atacar; repita para o combo</dd><dt>Espaço</dt><dd>pulo e pulo duplo</dd><dt>Shift</dt><dd>dash; para a frente, persegue o rival. Apanhando, vira Estática: volta nas costas dele (gasta 35 de mana)</dd><dt>1 e 2 (ou R e F)</dt><dd>skills, gastam 25 e 40 de mana</dd><dt>Botão direito ou K</dt><dd>defesa; na hora exata, apara</dd><dt>E</dt><dd>especial, só com a mana cheia</dd><dt>Modo Ritmo</dt><dd>segure a mana cheia por 6 segundos. Aí o som do seu lutador some da música e quem toca é você: ataque quando o anel fechar no rival. Fora do tempo não tira vida</dd><dt>Q</dt><dd>prende ou solta a mira</dd><dt>Esc ou P</dt><dd>pausa</dd>'}}
for n,v in V.items():
    d=f'../dist/{n}'; shutil.rmtree(d,ignore_errors=True); os.makedirs(d)
    h=base
    for k,t in v.items(): h=h.replace('{{'+k+'}}',t)
    open(d+'/index.html','w',encoding='utf8').write(h)
    for f in ['jogo.css','audio.js','faixas.js','lutadores.js','modelos.js','arena.js','ritmo.js','jogo.js']: shutil.copy(f,d)
    shutil.copytree('musicas',d+'/musicas'); shutil.copytree('sons',d+'/sons'); shutil.copytree('cenario',d+'/cenario'); os.makedirs(d+'/modelos')
    for f in os.listdir('modelos'):
        if f.endswith('.glb') and f not in ('espada.glb','rifle.glb') and (f.endswith('_m.glb') != (n=='celular')): continue
        shutil.copy('modelos/'+f,d+'/modelos')
