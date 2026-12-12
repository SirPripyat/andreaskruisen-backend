-- CreateEnum
CREATE TYPE "Confederation" AS ENUM ('UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC');

-- AlterEnum
ALTER TYPE "TournamentFormat" ADD VALUE 'CHAMPIONS';

-- AlterTable
ALTER TABLE "Nationality" ADD COLUMN     "confederation" "Confederation";

-- Backfill da confederação de cada país, pelo nome em pt-BR que o scraper
-- grava. País que não estiver aqui (ou criado depois) fica null e os times
-- das ligas dele não entram no sorteio por cota até ser classificado.
UPDATE "Nationality" SET "confederation" = 'UEFA' WHERE "name" IN (
  'Albânia', 'Alemanha', 'Andorra', 'Armênia', 'Azerbaijão', 'Bielo-Rússia',
  'Bulgária', 'Bélgica', 'Bósnia-Herzegovina', 'Cazaquistão', 'Chipre',
  'Croácia', 'Dinamarca', 'Escócia', 'Eslováquia', 'Eslovênia', 'Espanha',
  'Estônia', 'Finlândia', 'França', 'Geórgia', 'Gibraltar', 'Grécia',
  'Holanda', 'Hungria', 'Ilhas Faroe', 'Inglaterra', 'Irlanda',
  'Irlanda do Norte', 'Islândia', 'Israel', 'Itália', 'Kosovo', 'Letônia',
  'Liechtenstein', 'Lituânia', 'Luxemburgo', 'Malta', 'Moldávia',
  'Montenegro', 'North Macedonia', 'Noruega', 'País de Gales',
  'Países Baixos', 'Polônia', 'Portugal', 'República Tcheca', 'Romênia',
  'Rússia', 'Suécia', 'Suíça', 'Sérvia', 'Turquia', 'Ucrânia', 'Áustria'
);

UPDATE "Nationality" SET "confederation" = 'CONMEBOL' WHERE "name" IN (
  'Argentina', 'Bolivia', 'Bolívia', 'Brasil', 'Chile', 'Colômbia',
  'Ecuador', 'Equador', 'Paraguai', 'Peru', 'Uruguai', 'Venezuela'
);

UPDATE "Nationality" SET "confederation" = 'CONCACAF' WHERE "name" IN (
  'Antígua e Barbuda', 'Barbados', 'Bermuda', 'Canadá', 'Costa Rica', 'Cuba',
  'Curaçao', 'El Salvador', 'Estados Unidos', 'French Guiana', 'Granada',
  'Guadeloupe', 'Guatemala', 'Guiana', 'Guiana Francesa', 'Haiti',
  'Honduras', 'Ilhas Turks e Caicos', 'Jamaica', 'Martinique', 'Montserrat',
  'México', 'Panama', 'Panamá', 'Porto Rico', 'República Dominicana',
  'Santa Lúcia', 'Suriname', 'São Cristóvão e Neves',
  'São Vicente e Granadinas', 'Trinidad e Tobago'
);

UPDATE "Nationality" SET "confederation" = 'CAF' WHERE "name" IN (
  'Angola', 'Argélia', 'Benin', 'Burkina Fasso', 'Burundi', 'Cabo Verde',
  'Camarões', 'Cape Verde Islands', 'Chade', 'Comores', 'Congo',
  'Costa do Marfim', 'Egito', 'Eritreia', 'Gabão', 'Gana', 'Guinea', 'Guiné',
  'Guiné Equatorial', 'Guiné-Bissau', 'Gâmbia', 'Libéria', 'Líbia',
  'Madagascar', 'Malauí', 'Mali', 'Marrocos', 'Mauritânia', 'Maurício',
  'Moçambique', 'Namíbia', 'Nigéria', 'Níger', 'Quênia', 'RD Congo',
  'RD do Congo', 'Rep. Centro-Africana', 'Ruanda', 'Senegal', 'Serra Leoa',
  'Somália', 'Sudão do Sul', 'São Tomé e Príncipe', 'Tanzânia', 'Togo',
  'Tunísia', 'Uganda', 'Zimbábue', 'Zâmbia', 'África do Sul'
);

UPDATE "Nationality" SET "confederation" = 'AFC' WHERE "name" IN (
  'Afeganistão', 'Arábia Saudita', 'Austrália', 'Bangladesh', 'Catar',
  'China', 'Coreia do Norte', 'Coreia do Sul', 'Emirados Árabes Unidos',
  'Filipinas', 'Hong Kong', 'Indonésia', 'Iraque', 'Irã', 'Iêmen', 'Japão',
  'Jordânia', 'Líbano', 'Malásia', 'Omã', 'Palestina', 'Paquistão',
  'Sri Lanka', 'Síria', 'Tailândia', 'Taipé Chinês', 'Uzbequistão', 'Vietnã',
  'Índia'
);

UPDATE "Nationality" SET "confederation" = 'OFC' WHERE "name" IN (
  'Nova Caledônia', 'Nova Zelândia', 'Vanuatu'
);
