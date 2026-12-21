class App {
  constructor() {
    this.currentUser = null;
    this.role = null;
    this.db = null;
    this.auth = null;
    this.chartGastos = null;
    this.chartMotoristas = null;
    this.chartLucro = null;
    this.todasViagens = [];
    this.todosVeiculos = [];
    this.todosUsuarios = [];
    this.todasManutencoes = [];
    this.todasNFs = [];
  }

  init() {
    firebase.initializeApp(firebaseConfig);
    this.auth = firebase.auth();
    this.db = firebase.firestore();

    document.getElementById('login-form').onsubmit = (e) => this.login(e);
    document.getElementById('cadastro-form').onsubmit = (e) => this.cadastrar(e);

    this.auth.onAuthStateChanged((user) => this.onAuthStateChanged(user));

    ['nv-distancia', 'nv-diesel-v', 'nv-arla', 'nv-alimentacao', 'nv-outras', 'nv-frete'].forEach((id) => {
      document.getElementById(id).oninput = () => this.calcularTotalModal();
    });

    document.getElementById('nv-data').valueAsDate = new Date();
    document.getElementById('nf-data').valueAsDate = new Date();
    document.getElementById('man-data').valueAsDate = new Date();
  }

  /* ====================== AUTH ====================== */
  onAuthStateChanged(user) {
    this.currentUser = user;
    const authView = document.getElementById('auth-view');
    const dashMotorista = document.getElementById('dashboard-motorista');
    const dashAdmin = document.getElementById('dashboard-admin');
    const navUser = document.getElementById('nav-user');
    const navName = document.getElementById('nav-user-name');

    if (!user) {
      authView.classList.remove('hidden');
      dashMotorista.classList.add('hidden');
      dashAdmin.classList.add('hidden');
      navUser.classList.add('hidden');
      return;
    }

    authView.classList.add('hidden');
    navUser.classList.remove('hidden');

    this.db.collection('users').doc(user.uid).get().then((doc) => {
      if (doc.exists) {
        const data = doc.data();
        this.role = data.role || 'motorista';
        navName.textContent = data.nome || user.email;
      } else {
        this.role = 'motorista';
        navName.textContent = user.email;
      }

      if (this.role === 'admin') {
        dashMotorista.classList.add('hidden');
        dashAdmin.classList.remove('hidden');
        this.carregarAdmin();
      } else {
        dashAdmin.classList.add('hidden');
        dashMotorista.classList.remove('hidden');
        this.renderMotorista();
      }
    }).catch(() => {
      this.role = 'motorista';
      dashMotorista.classList.remove('hidden');
      dashAdmin.classList.add('hidden');
      this.renderMotorista();
    });
  }

  goHome() {
    if (this.role === 'admin') this.carregarAdmin();
    else this.renderMotorista();
  }

  login(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const senha = document.getElementById('login-senha').value;
    this.auth.signInWithEmailAndPassword(email, senha).catch((err) => {
      this.toast('Erro ao entrar: ' + err.message, 'error');
    });
  }

  cadastrar(e) {
    e.preventDefault();
    const nome = document.getElementById('cad-nome').value;
    const email = document.getElementById('cad-email').value;
    const senha = document.getElementById('cad-senha').value;
    const role = document.getElementById('cad-role').value;

    this.auth.createUserWithEmailAndPassword(email, senha)
      .then((cred) => cred.user.updateProfile({ displayName: nome }).then(() => cred.user))
      .then((user) => this.db.collection('users').doc(user.uid).set({
        nome, email, role, createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }))
      .then(() => {
        this.toast('Conta criada com sucesso! Faça login.', 'success');
        this.hideCadastro();
      })
      .catch((err) => this.toast('Erro ao criar conta: ' + err.message, 'error'));
  }

  showCadastro() {
    document.getElementById('cadastro-view').classList.remove('hidden');
  }
  hideCadastro() {
    document.getElementById('cadastro-view').classList.add('hidden');
    document.getElementById('cadastro-form').reset();
  }

  signOut() {
    this.auth.signOut();
  }

  /* ====================== TOAST ====================== */
  toast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border min-w-[300px] ${
      type === 'error' ? 'border-rose-500 bg-rose-900/80 text-white' : 'border-cyan-500 bg-emerald-900/80 text-white'
    }`;
    el.innerHTML = `<i class="fas fa-${type === 'error' ? 'exclamation-circle' : 'check-circle'}"></i><span>${msg}</span>`;
    container.appendChild(el);
    setTimeout(() => el.classList.add('translate-y-0', 'opacity-100'), 10);
    el.style.transform = 'translateY(20px)';
    el.style.opacity = '0';
    el.style.transition = 'all 0.3s';
    setTimeout(() => {
      el.style.transform = 'translateY(20px)';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 3500);
  }

  /* ====================== MOTORISTA ====================== */
  async renderMotorista() {
    document.getElementById('motorista-nome').textContent = this.currentUser.displayName || this.currentUser.email;
    await this.loadVeiculosSelect('nv-veiculo');
    await this.loadResumoMotorista();
    await this.loadMinhasViagens();
    await this.loadNFsMotorista();
    await this.loadManutencoesMotorista();
    this.motoristaTab('geral');
  }

  motoristaTab(tab) {
    document.querySelectorAll('#tab-m-geral, #tab-m-viagens, #tab-m-financeiro, #tab-m-manutencao').forEach(b => {
      b.classList.remove('active-tab', 'text-cyan-400', 'border-b-2', 'border-cyan-500', 'bg-cyan-500/10');
      b.classList.add('text-slate-400');
    });
    document.querySelectorAll('#tab-m-geral-content, #tab-m-viagens-content, #tab-m-financeiro-content, #tab-m-manutencao-content').forEach(c => c.classList.add('hidden'));

    const btn = document.getElementById('tab-m-' + tab);
    btn.classList.remove('text-slate-400');
    btn.classList.add('active-tab', 'text-cyan-400', 'border-b-2', 'border-cyan-500', 'bg-cyan-500/10');
    document.getElementById('tab-m-' + tab + '-content').classList.remove('hidden');
  }

  async loadResumoMotorista() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('viagens').where('motoristaId', '==', uid).get();
    let total = 0, dist = 0, receita = 0, despesa = 0, dieselL = 0;

    snap.forEach((doc) => {
      const v = doc.data();
      total++;
      dist += Number(v.distanciaKm || 0);
      receita += Number(v.valorFrete || 0);
      despesa += Number(v.valorTotal || 0);
      dieselL += Number(v.dieselLitros || 0);
    });

    document.getElementById('m-card-total').textContent = total;
    document.getElementById('m-card-receita').textContent = this.formatMoney(receita);
    document.getElementById('m-card-dist').textContent = dist.toFixed(1) + ' km';
    document.getElementById('m-card-lucro').textContent = this.formatMoney(receita - despesa);
  }

  async loadMinhasViagens() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('viagens').where('motoristaId', '==', uid).get();
    const tbody = document.getElementById('m-tabela-viagens');
    const tbodyDet = document.getElementById('m-tabela-viagens-detalhada');
    tbody.innerHTML = '';
    tbodyDet.innerHTML = '';

    const viagens = [];
    snap.forEach((doc) => viagens.push({ id: doc.id, ...doc.data() }));
    viagens.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    viagens.forEach((v) => {
      const lucro = Number(v.valorFrete || 0) - Number(v.valorTotal || 0);

      // Resumo
      const tr = document.createElement('tr');
      tr.className = 'animate-slide-in';
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${this.formatDate(v.createdAt)}</td>
        <td class="p-4 text-slate-300">${v.placa || '-'} <span class="text-xs text-slate-500 ml-1">(${v.veiculoModelo || ''})</span></td>
        <td class="p-4 text-slate-300">${v.origem} → ${v.destino}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(Number(v.valorFrete || 0))}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(Number(v.valorTotal || 0))}</td>
        <td class="p-4 text-slate-300 text-right ${lucro >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${this.formatMoney(lucro)}</td>
        <td class="p-4"><span class="badge badge-${v.status || 'pendente'}">${this.labelStatus(v.status)}</span></td>
      `;
      tbody.appendChild(tr);

      // Detalhada
      const tr2 = document.createElement('tr');
      tr2.className = 'animate-slide-in';
      tr2.innerHTML = `
        <td class="p-4 text-slate-300">${this.formatDate(v.createdAt)}</td>
        <td class="p-4 text-slate-300">${v.placa || '-'} <span class="text-xs text-slate-500 block">(${v.veiculoModelo || ''})</span></td>
        <td class="p-4 text-slate-300">${v.origem} → ${v.destino}</td>
        <td class="p-4 text-slate-300 text-right">${Number(v.distanciaKm || 0).toFixed(1)} km</td>
        <td class="p-4 text-slate-300 text-right">${Number(v.dieselLitros || 0).toFixed(1)} L</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(Number(v.valorFrete || 0))}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(Number(v.valorTotal || 0))}</td>
        <td class="p-4 text-slate-300 text-right ${lucro >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${this.formatMoney(lucro)}</td>
        <td class="p-4"><span class="badge badge-${v.status || 'pendente'}">${this.labelStatus(v.status)}</span></td>
      `;
      tbodyDet.appendChild(tr2);
    });
  }

  /* ====================== MODAL NOVA VIAGEM ====================== */
  async abrirModalNovaViagem() {
    document.getElementById('modal-nova-viagem').classList.remove('hidden');
    document.getElementById('form-nova-viagem').reset();
    document.getElementById('nv-data').valueAsDate = new Date();
    document.getElementById('nv-arla').value = 0;
    document.getElementById('nv-alimentacao').value = 0;
    document.getElementById('nv-outras').value = 0;
    document.getElementById('nv-frete').value = 0;
    await this.loadVeiculosSelect('nv-veiculo');
    this.calcularTotalModal();
  }

  fecharModal() {
    document.getElementById('modal-nova-viagem').classList.add('hidden');
  }

  async loadVeiculosSelect(selectId) {
    const select = document.getElementById(selectId);
    const atual = select.value;
    select.innerHTML = '<option value="">Selecione um veículo</option>';

    const snap = await this.db.collection('veiculos').where('ativo', '==', true).get();
    snap.forEach((doc) => {
      const v = doc.data();
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = `${v.placa} - ${v.modelo || 'Veículo'}`;
      select.appendChild(opt);
    });
    select.value = atual;
  }

  calcularTotalModal() {
    const dieselV = parseFloat(document.getElementById('nv-diesel-v').value) || 0;
    const arla = parseFloat(document.getElementById('nv-arla').value) || 0;
    const alim = parseFloat(document.getElementById('nv-alimentacao').value) || 0;
    const outras = parseFloat(document.getElementById('nv-outras').value) || 0;
    const frete = parseFloat(document.getElementById('nv-frete').value) || 0;
    const totalDespesa = dieselV + arla + alim + outras;
    const lucro = frete - totalDespesa;

    document.getElementById('nv-total-despesas').textContent = this.formatMoney(totalDespesa);
    document.getElementById('nv-lucro-viagem').textContent = this.formatMoney(lucro);
    document.getElementById('nv-lucro-viagem').className = `text-sm font-bold ${lucro >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
  }

  async salvarViagem(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const original = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Salvando...';
    btn.disabled = true;

    try {
      const veiculoId = document.getElementById('nv-veiculo').value;
      const data = document.getElementById('nv-data').value;
      const origem = document.getElementById('nv-origem').value;
      const destino = document.getElementById('nv-destino').value;
      const distancia = parseFloat(document.getElementById('nv-distancia').value) || 0;
      const dieselL = parseFloat(document.getElementById('nv-diesel-l').value) || 0;
      const dieselV = parseFloat(document.getElementById('nv-diesel-v').value) || 0;
      const arla = parseFloat(document.getElementById('nv-arla').value) || 0;
      const alim = parseFloat(document.getElementById('nv-alimentacao').value) || 0;
      const outras = parseFloat(document.getElementById('nv-outras').value) || 0;
      const frete = parseFloat(document.getElementById('nv-frete').value) || 0;
      const obs = document.getElementById('nv-obs').value;

      if (!veiculoId || !data || !origem || !destino) {
        this.toast('Preencha veículo, data, origem e destino.', 'error');
        return;
      }

      let placa = '', modelo = '';
      if (veiculoId) {
        const doc = await this.db.collection('veiculos').doc(veiculoId).get();
        if (doc.exists) {
          placa = doc.data().placa || '';
          modelo = doc.data().modelo || '';
        }
      }

      const valorTotal = dieselV + arla + alim + outras;

      await this.db.collection('viagens').add({
        motoristaId: this.currentUser.uid,
        motoristaNome: this.currentUser.displayName || this.currentUser.email,
        veiculoId, veiculoModelo: modelo, placa,
        dataSaida: data, origem, destino,
        distanciaKm: distancia,
        dieselLitros: dieselL, dieselValor: dieselV,
        arla, alimentacao: alim, outrasDespesas: outras,
        valorFrete: frete,
        valorTotal,
        status: 'pendente',
        observacoes: obs,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      this.fecharModal();
      this.loadResumoMotorista();
      this.loadMinhasViagens();
      this.toast('Viagem lançada com sucesso! Aguarde aprovação do admin.', 'success');
    } catch (err) {
      this.toast('Erro ao salvar viagem: ' + err.message, 'error');
    } finally {
      btn.innerHTML = original;
      btn.disabled = false;
    }
  }

  /* ====================== MOTORISTA: FINANCEIRO NF ====================== */
  async loadNFsMotorista() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('nfs').where('usuarioId', '==', uid).get();
    const tbody = document.getElementById('m-tabela-nfs');
    tbody.innerHTML = '';

    let count = 0, valor = 0, pendentes = 0, aprovadas = 0;
    const nfs = [];
    snap.forEach((doc) => {
      const n = doc.data();
      nfs.push({ id: doc.id, ...n });
      count++;
      valor += Number(n.valor || 0);
      if (n.status === 'pendente') pendentes++;
      if (n.status === 'aprovada') aprovadas++;
    });

    document.getElementById('m-nf-count').textContent = count;
    document.getElementById('m-nf-valor').textContent = this.formatMoney(valor);
    document.getElementById('m-nf-pendentes').textContent = pendentes;
    document.getElementById('m-nf-aprovadas').textContent = aprovadas;

    nfs.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    nfs.forEach((n) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${n.numero || '-'}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(n.valor || 0)}</td>
        <td class="p-4 text-slate-300">${n.tipo === 'frete' ? 'Frete' : 'Despesa'}</td>
        <td class="p-4 text-slate-300">${this.formatDate(n.createdAt)}</td>
        <td class="p-4"><span class="badge badge-${n.status || 'pendente'}">${this.labelStatus(n.status)}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  async enviarNFMotorista(e) {
    e.preventDefault();
    const numero = document.getElementById('nf-numero').value.trim();
    const valor = parseFloat(document.getElementById('nf-valor').value) || 0;
    const data = document.getElementById('nf-data').value;
    const tipo = document.getElementById('nf-tipo').value;
    if (!numero || !data) { this.toast('Preencha número e data da NF.', 'error'); return; }

    await this.db.collection('nfs').add({
      usuarioId: this.currentUser.uid,
      usuarioNome: this.currentUser.displayName || this.currentUser.email,
      numero, valor, tipo, data,
      status: 'pendente',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    e.target.reset();
    document.getElementById('nf-data').valueAsDate = new Date();
    this.loadNFsMotorista();
    this.toast('NF enviada com sucesso!', 'success');
  }

  /* ====================== MOTORISTA: MANUTENÇÃO ====================== */
  async loadManutencoesMotorista() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('manutencoes').where('usuarioId', '==', uid).get();
    const tbody = document.getElementById('m-tabela-manutencao');
    tbody.innerHTML = '';

    let count = 0, valor = 0, pneuCompra = 0, pneuServico = 0;
    const mans = [];
    snap.forEach((doc) => {
      const m = doc.data();
      mans.push({ id: doc.id, ...m });
      count++;
      valor += Number(m.valor || 0);
      if (m.tipo === 'pneu_compra') pneuCompra += Number(m.valor || 0);
      else if (['pneu_troca', 'pneu_vulcanizacao', 'pneu_colagem'].includes(m.tipo)) pneuServico += Number(m.valor || 0);
    });

    document.getElementById('m-man-count').textContent = count;
    document.getElementById('m-man-valor').textContent = this.formatMoney(valor);
    document.getElementById('m-man-pneu-compra').textContent = this.formatMoney(pneuCompra);
    document.getElementById('m-man-pneu-servico').textContent = this.formatMoney(pneuServico);

    mans.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    mans.forEach((m) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${this.formatDate(m.createdAt)}</td>
        <td class="p-4 text-slate-300">${this.labelTipoManutencao(m.tipo)}</td>
        <td class="p-4 text-slate-300">${m.descricao || '-'}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(m.valor || 0)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  async lancarManutencaoMotorista(e) {
    e.preventDefault();
    const tipo = document.getElementById('man-tipo').value;
    const descricao = document.getElementById('man-descricao').value.trim();
    const valor = parseFloat(document.getElementById('man-valor').value) || 0;
    const data = document.getElementById('man-data').value;
    if (!tipo || !descricao || !data) { this.toast('Preencha todos os campos.', 'error'); return; }

    await this.db.collection('manutencoes').add({
      usuarioId: this.currentUser.uid,
      usuarioNome: this.currentUser.displayName || this.currentUser.email,
      veiculoId: null,
      tipo, descricao, valor, data,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    e.target.reset();
    document.getElementById('man-data').valueAsDate = new Date();
    this.loadManutencoesMotorista();
    this.toast('Manutenção lançada com sucesso!', 'success');
  }

  /* ====================== ADMIN ====================== */
  carregarAdmin() {
    this.loadUsuariosSelect();
    this.carregarResumoAdmin();
    this.carregarTabelaAdmin();
    this.carregarGraficos();
    this.carregarLucroAdmin();
    this.carregarVeiculosAdmin();
    this.carregarMotoristasAdmin();
    this.carregarManutencoesAdmin();
    this.carregarNFsAdmin();
    this.adminTab('geral');
  }

  adminTab(tab) {
    document.querySelectorAll('[id^="tab-a-"]').forEach(b => {
      b.classList.remove('active-tab', 'text-cyan-400', 'border-b-2', 'border-cyan-500', 'bg-cyan-500/10');
      b.classList.add('text-slate-400');
    });
    document.querySelectorAll('[id^="tab-a-"][id$="-content"]').forEach(c => c.classList.add('hidden'));

    const btn = document.getElementById('tab-a-' + tab);
    btn.classList.remove('text-slate-400');
    btn.classList.add('active-tab', 'text-cyan-400', 'border-b-2', 'border-cyan-500', 'bg-cyan-500/10');
    document.getElementById('tab-a-' + tab + '-content').classList.remove('hidden');
  }

  limparFiltros() {
    document.getElementById('filtro-motorista').value = '';
    document.getElementById('filtro-status').value = '';
    this.carregarAdmin();
  }

  async loadUsuariosSelect() {
    const snap = await this.db.collection('users').where('role', '==', 'motorista').get();
    const select = document.getElementById('filtro-motorista');
    const atual = select.value;
    select.innerHTML = '<option value="">Todos</option>';
    this.todosUsuarios = [];
    snap.forEach((doc) => {
      const u = doc.data();
      this.todosUsuarios.push({ id: doc.id, ...u });
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = u.nome || u.email;
      select.appendChild(opt);
    });
    select.value = atual;

    const cv = document.getElementById('cv-motorista');
    const atualCv = cv.value;
    cv.innerHTML = '<option value="">Motorista responsável (opcional)</option>';
    this.todosUsuarios.forEach((u) => {
      const opt = document.createElement('option');
      opt.value = u.id;
      opt.textContent = u.nome || u.email;
      cv.appendChild(opt);
    });
    cv.value = atualCv;

    // Select veículo manutenção admin
    const mv = document.getElementById('man-veiculo');
    const snapV = await this.db.collection('veiculos').where('ativo', '==', true).get();
    const atualMV = mv.value;
    mv.innerHTML = '<option value="">Selecione o veículo</option>';
    snapV.forEach((doc) => {
      const v = doc.data();
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = `${v.placa} - ${v.modelo || 'Veículo'}`;
      mv.appendChild(opt);
    });
    mv.value = atualMV;
  }

  async carregarResumoAdmin() {
    const snap = await this.db.collection('viagens').get();
    let total = 0, receita = 0, despesa = 0, dieselL = 0, arla = 0;
    snap.forEach((doc) => {
      const v = doc.data();
      total++;
      receita += Number(v.valorFrete || 0);
      despesa += Number(v.valorTotal || 0);
      dieselL += Number(v.dieselLitros || 0);
      arla += Number(v.arla || 0);
    });
    document.getElementById('a-card-viagens').textContent = total;
    document.getElementById('a-card-receita').textContent = this.formatMoney(receita);
    document.getElementById('a-card-despesa').textContent = this.formatMoney(despesa);
    document.getElementById('a-card-lucro').textContent = this.formatMoney(receita - despesa);
    document.getElementById('a-card-diesel').textContent = dieselL.toFixed(1);
    document.getElementById('a-card-arla').textContent = this.formatMoney(arla);
  }

  async carregarLucroAdmin() {
    // Receitas (frete de todas viagens)
    const snapV = await this.db.collection('viagens').get();
    let receitaTotal = 0, despesaOper = 0;
    const porMes = {};
    snapV.forEach((doc) => {
      const v = doc.data();
      receitaTotal += Number(v.valorFrete || 0);
      despesaOper += Number(v.valorTotal || 0);
      const mes = (v.dataSaida || '').substring(0, 7);
      if (!mes) return;
      if (!porMes[mes]) porMes[mes] = { receita: 0, despesa: 0, manutencao: 0 };
      porMes[mes].receita += Number(v.valorFrete || 0);
      porMes[despesaOper ? 'despesa' : 'receita'];
      porMes[mes].despesa += Number(v.valorTotal || 0);
    });

    // Manutenções
    const snapM = await this.db.collection('manutencoes').get();
    let manutencaoTotal = 0;
    snapM.forEach((doc) => {
      const m = doc.data();
      manutencaoTotal += Number(m.valor || 0);
      const mes = (m.data || '').substring(0, 7);
      if (mes && porMes[mes]) porMes[mes].manutencao += Number(m.valor || 0);
    });

    document.getElementById('lucro-receita').textContent = this.formatMoney(receitaTotal);
    document.getElementById('lucro-despesas').textContent = this.formatMoney(despesaOper);
    document.getElementById('lucro-manutencoes').textContent = this.formatMoney(manutencaoTotal);
    const lucroLiquido = receitaTotal - despesaOper - manutencaoTotal;
    document.getElementById('lucro-liquido').textContent = this.formatMoney(lucroLiquido);
    document.getElementById('lucro-liquido').className = `text-4xl font-bold ${lucroLiquido >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;

    // Tabela lucro por mês
    const tbody = document.getElementById('tabela-lucro-mes');
    tbody.innerHTML = '';
    const meses = Object.keys(porMes).sort();
    meses.forEach((mes) => {
      const d = porMes[mes];
      const lucro = d.receita - d.despesa - d.manutencao;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${mes}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(d.receita)}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(d.despesa)}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(d.manutencao)}</td>
        <td class="p-4 text-slate-300 text-right font-bold ${lucro >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${this.formatMoney(lucro)}</td>
      `;
      tbody.appendChild(tr);
    });

    // Gráfico lucro
    const ctx = document.getElementById('graficoLucro').getContext('2d');
    if (this.chartLucro) this.chartLucro.destroy();
    this.chartLucro = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: meses,
        datasets: [{
          label: 'Lucro (R$)',
          data: meses.map((m) => porMes[m].receita - porMes[m].despesa - porMes[m].manutencao),
          backgroundColor: '#06b6d4',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
        }
      }
    });
  }

  async carregarTabelaAdmin() {
    const filtroMotorista = document.getElementById('filtro-motorista').value;
    const filtroStatus = document.getElementById('filtro-status').value;

    const snap = await this.db.collection('viagens').get();
    let viagens = [];
    snap.forEach((doc) => viagens.push({ id: doc.id, ...doc.data() }));

    viagens = viagens.filter((v) => {
      if (filtroMotorista && v.motoristaId !== filtroMotorista) return false;
      if (filtroStatus && v.status !== filtroStatus) return false;
      return true;
    });

    viagens.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    this.todasViagens = viagens;

    const tbody = document.getElementById('a-tabela-viagens');
    tbody.innerHTML = '';

    if (viagens.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="p-8 text-center text-slate-500">Nenhuma viagem encontrada.</td></tr>`;
      return;
    }

    const nomes = {};
    this.todosUsuarios.forEach((u) => { nomes[u.id] = u.nome || u.email; });

    viagens.forEach((v) => {
      const lucro = Number(v.valorFrete || 0) - Number(v.valorTotal || 0);
      const tr = document.createElement('tr');
      tr.className = 'animate-slide-in';
      const statusClass = 'badge-' + (v.status || 'pendente');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${nomes[v.motoristaId] || v.motoristaNome || '-'}</td>
        <td class="p-4 text-slate-300">${v.placa || '-'} <span class="text-xs text-slate-500 block">(${v.veiculoModelo || ''})</span></td>
        <td class="p-4 text-slate-300">${v.origem} → ${v.destino}</td>
        <td class="p-4 text-slate-300 text-right">${Number(v.distanciaKm || 0).toFixed(1)} km</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(Number(v.valorFrete || 0))}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(Number(v.valorTotal || 0))}</td>
        <td class="p-4 text-slate-300 text-right font-bold ${lucro >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${this.formatMoney(lucro)}</td>
        <td class="p-4"><span class="badge ${statusClass}">${this.labelStatus(v.status)}</span></td>
        <td class="p-4">
          <div class="flex gap-2">
            <button onclick="app.mudarStatus('${v.id}', 'aprovada')" class="text-xs text-emerald-400 hover:text-emerald-300 underline">Aprovar</button>
            <button onclick="app.mudarStatus('${v.id}', 'rejeitada')" class="text-xs text-rose-400 hover:text-rose-300 underline">Rejeitar</button>
            <button onclick="app.mudarStatus('${v.id}', 'paga')" class="text-xs text-indigo-400 hover:text-indigo-300 underline">Pagar</button>
            <button onclick="app.mudarStatus('${v.id}', 'pendente')" class="text-xs text-slate-500 hover:text-slate-300 underline">Pendente</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async mudarStatus(id, status) {
    await this.db.collection('viagens').doc(id).update({ status });
    this.carregarTabelaAdmin();
    this.carregarResumoAdmin();
    this.carregarLucroAdmin();
    this.toast('Status atualizado para ' + this.labelStatus(status), 'success');
  }

  /* ====================== ADMIN: VEÍCULOS ====================== */
  async carregarVeiculosAdmin() {
    const snap = await this.db.collection('veiculos').get();
    let total = 0, ativos = 0;
    const tbody = document.getElementById('tabela-veiculos');
    tbody.innerHTML = '';

    snap.forEach((doc) => {
      const v = doc.data();
      total++;
      if (v.ativo) ativos++;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300 font-mono">${v.placa || '-'}</td>
        <td class="p-4 text-slate-300">${v.modelo || '-'}</td>
        <td class="p-4 text-slate-300">${v.motoristaNome || '-'}</td>
        <td class="p-4"><span class="badge ${v.ativo ? 'badge-aprovada' : 'badge-rejeitada'}">${v.ativo ? 'Ativo' : 'Inativo'}</span></td>
        <td class="p-4">
          <button onclick="app.toggleVeiculo('${doc.id}', ${!v.ativo})" class="text-xs ${v.ativo ? 'text-rose-400' : 'text-emerald-400'} hover:underline">
            ${v.ativo ? 'Desativar' : 'Ativar'}
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('a-card-frota').textContent = total;
    document.getElementById('a-card-ativos').textContent = ativos;
  }

  async cadastrarVeiculo(e) {
    e.preventDefault();
    const placa = document.getElementById('cv-placa').value.trim();
    const modelo = document.getElementById('cv-modelo').value.trim();
    const motoristaId = document.getElementById('cv-motorista').value || null;
    if (!placa || !modelo) { this.toast('Preencha placa e modelo.', 'error'); return; }

    let motoristaNome = '';
    if (motoristaId) {
      const doc = await this.db.collection('users').doc(motoristaId).get();
      if (doc.exists) motoristaNome = doc.data().nome || '';
    }

    await this.db.collection('veiculos').add({
      placa, modelo, motoristaId, motoristaNome, ativo: true,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    e.target.reset();
    document.getElementById('cv-motorista').value = '';
    await this.loadVeiculosSelect('nv-veiculo');
    this.carregarVeiculosAdmin();
    this.carregarAdmin();
    this.toast('Veículo cadastrado!', 'success');
  }

  async toggleVeiculo(id, ativo) {
    await this.db.collection('veiculos').doc(id).update({ ativo });
    this.carregarVeiculosAdmin();
    await this.loadVeiculosSelect('nv-veiculo');
  }

  /* ====================== ADMIN: MOTORISTAS ====================== */
  async carregarMotoristasAdmin() {
    const snap = await this.db.collection('users').where('role', '==', 'motorista').get();
    const tbody = document.getElementById('tabela-motoristas');
    tbody.innerHTML = '';
    snap.forEach((doc) => {
      const u = doc.data();
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${u.nome || '-'}</td>
        <td class="p-4 text-slate-300">${u.email || '-'}</td>
        <td class="p-4 text-slate-300">${u.cnh || '-'}</td>
        <td class="p-4 text-slate-300">${u.veiculoPlaca || '-'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  async cadastrarMotorista(e) {
    e.preventDefault();
    const nome = document.getElementById('cm-nome').value.trim();
    const email = document.getElementById('cm-email').value.trim();
    const cnh = document.getElementById('cm-cnh').value.trim();
    if (!nome || !email || !cnh) { this.toast('Preencha todos os campos.', 'error'); return; }

    try {
      const cred = await this.auth.createUserWithEmailAndPassword(email, 'Carreta@2024');
      await cred.user.updateProfile({ displayName: nome });
      await this.db.collection('users').doc(cred.user.uid).set({
        nome, email, cnh, role: 'motorista', criadoPorAdmin: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      e.target.reset();
      this.carregarMotoristasAdmin();
      this.toast('Motorista cadastrado! Senha inicial: Carreta@2024', 'success');
    } catch (err) {
      this.toast('Erro ao criar motorista: ' + err.message, 'error');
    }
  }

  /* ====================== ADMIN: MANUTENÇÕES ====================== */
  async carregarManutencoesAdmin() {
    const snap = await this.db.collection('manutencoes').get();
    let gastoTotal = 0;
    const tbody = document.getElementById('tabela-manutencoes');
    tbody.innerHTML = '';
    this.todasManutencoes = [];

    snap.forEach((doc) => {
      const m = doc.data();
      this.todasManutencoes.push({ id: doc.id, ...m });
      gastoTotal += Number(m.valor || 0);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${this.formatDate(m.createdAt)}</td>
        <td class="p-4 text-slate-300">${m.placa || '-'}</td>
        <td class="p-4 text-slate-300">${this.labelTipoManutencao(m.tipo)}</td>
        <td class="p-4 text-slate-300">${m.descricao || '-'}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(m.valor || 0)}</td>
        <td class="p-4 text-slate-300">${m.usuarioNome || '-'}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('a-card-gasto-man').textContent = this.formatMoney(gastoTotal);
    document.getElementById('a-card-man-pendente').textContent = this.todasManutencoes.length;
  }

  async lancarManutencaoAdmin(e) {
    e.preventDefault();
    const veiculoId = document.getElementById('man-veiculo').value;
    const tipo = document.getElementById('man-tipo-admin').value;
    const descricao = document.getElementById('man-descricao-admin').value.trim();
    const valor = parseFloat(document.getElementById('man-valor-admin').value) || 0;
    if (!veiculoId || !tipo || !descricao) { this.toast('Preencha todos os campos.', 'error'); return; }

    let placa = '';
    const doc = await this.db.collection('veiculos').doc(veiculoId).get();
    if (doc.exists) placa = doc.data().placa || '';

    await this.db.collection('manutencoes').add({
      veiculoId, placa,
      usuarioId: this.currentUser.uid,
      usuarioNome: this.currentUser.displayName || this.currentUser.email,
      tipo, descricao, valor,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    e.target.reset();
    this.carregarManutencoesAdmin();
    this.carregarLucroAdmin();
    this.toast('Manutenção lançada com sucesso!', 'success');
  }

  /* ====================== ADMIN: FINANCEIRO NF ====================== */
  async carregarNFsAdmin() {
    const snap = await this.db.collection('nfs').get();
    let count = 0, valor = 0, pendentes = 0, aprovadas = 0;
    const tbody = document.getElementById('tabela-nfs');
    tbody.innerHTML = '';
    this.todasNFs = [];

    snap.forEach((doc) => {
      const n = doc.data();
      this.todasNFs.push({ id: doc.id, ...n });
      count++;
      valor += Number(n.valor || 0);
      if (n.status === 'pendente') pendentes++;
      if (n.status === 'aprovada') aprovadas++;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-4 text-slate-300">${n.usuarioNome || '-'}</td>
        <td class="p-4 text-slate-300 font-mono">${n.numero || '-'}</td>
        <td class="p-4 text-slate-300 text-right">${this.formatMoney(n.valor || 0)}</td>
        <td class="p-4 text-slate-300">${n.tipo === 'frete' ? 'Frete' : 'Despesa'}</td>
        <td class="p-4 text-slate-300">${this.formatDate(n.createdAt)}</td>
        <td class="p-4"><span class="badge badge-${n.status || 'pendente'}">${this.labelStatus(n.status)}</span></td>
        <td class="p-4">
          <button onclick="app.aprovarNF('${doc.id}', 'aprovada')" class="text-xs text-emerald-400 hover:underline">Aprovar</button>
          <button onclick="app.aprovarNF('${doc.id}', 'rejeitada')" class="text-xs text-rose-400 hover:underline">Rejeitar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('a-nf-count').textContent = count;
    document.getElementById('a-nf-valor').textContent = this.formatMoney(valor);
    document.getElementById('a-nf-pendentes').textContent = pendentes;
    document.getElementById('a-nf-aprovadas').textContent = aprovadas;
  }

  async aprovarNF(id, status) {
    await this.db.collection('nfs').doc(id).update({ status });
    this.carregarNFsAdmin();
    this.toast('NF ' + this.labelStatus(status), 'success');
  }

  /* ====================== GRÁFICOS ====================== */
  carregarGraficos() {
    const viagens = this.todasViagens;

    const porMes = {};
    viagens.forEach((v) => {
      const d = v.dataSaida || '';
      const mes = d.substring(0, 7);
      if (!mes) return;
      porMes[mes] = (porMes[mes] || 0) + Number(v.valorTotal || 0);
    });
    const labelsMes = Object.keys(porMes).sort();
    const dataMes = labelsMes.map((m) => porMes[m]);

    const ctx1 = document.getElementById('graficoGastos').getContext('2d');
    if (this.chartGastos) this.chartGastos.destroy();
    this.chartGastos = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: labelsMes,
        datasets: [{
          label: 'Gasto (R$)',
          data: dataMes,
          backgroundColor: '#06b6d4',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
        }
      }
    });

    const porMotorista = {};
    viagens.forEach((v) => {
      const nome = v.motoristaNome || v.motoristaId || 'Desconhecido';
      porMotorista[nome] = (porMotorista[nome] || 0) + Number(v.valorTotal || 0);
    });
    const labelsMot = Object.keys(porMotorista);
    const dataMot = labelsMot.map((n) => porMotorista[n]);

    const ctx2 = document.getElementById('graficoMotoristas').getContext('2d');
    if (this.chartMotoristas) this.chartMotoristas.destroy();
    this.chartMotoristas = new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels: labelsMot,
        datasets: [{
          data: dataMot,
          backgroundColor: ['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 }, padding: 20 } }
        },
        cutout: '70%'
      }
    });
  }

  /* ====================== EXPORTAR CSV ====================== */
  exportarCSV() {
    if (this.todasViagens.length === 0) {
      this.toast('Nenhum dado para exportar.', 'error');
      return;
    }
    const headers = ['Motorista','Veículo','Placa','Origem','Destino','Data','Distância (km)','Diesel (L)','Valor Frete (R$)','Valor Diesel (R$)','Arla (R$)','Alimentação (R$)','Outras (R$)','Total (R$)','Lucro (R$)','Status'];
    const rows = this.todasViagens.map((v) => [
      v.motoristaNome || '-', v.veiculoModelo || '-', v.placa || '-', v.origem, v.destino,
      v.dataSaida || '-', v.distanciaKm || 0, v.dieselLitros || 0, v.valorFrete || 0,
      v.dieselValor || 0, v.arla || 0, v.alimentacao || 0, v.outrasDespesas || 0,
      v.valorTotal || 0, Number(v.valorFrete || 0) - Number(v.valorTotal || 0), this.labelStatus(v.status)
    ]);
    const csv = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `b2r-viagens-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    this.toast('CSV exportado com sucesso!', 'success');
  }

  /* ====================== UTIL ====================== */
  formatMoney(v) {
    return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  formatDate(ts) {
    if (!ts) return '-';
    try {
      if (ts.toDate) return ts.toDate().toLocaleDateString('pt-BR');
      return new Date(ts).toLocaleDateString('pt-BR');
    } catch (e) { return '-'; }
  }

  labelStatus(status) {
    const map = { pendente: 'Pendente', aprovada: 'Aprovada', rejeitada: 'Rejeitada', paga: 'Paga' };
    return map[status] || 'Pendente';
  }

  labelTipoManutencao(tipo) {
    const map = {
      pneu_compra: 'Pneu - Compra',
      pneu_troca: 'Pneu - Troca',
      pneu_vulcanizacao: 'Pneu - Vulcanização',
      pneu_colagem: 'Pneu - Colagem',
      outro: 'Outro'
    };
    return map[tipo] || tipo;
  }
}

const app = new App();
app.init();
