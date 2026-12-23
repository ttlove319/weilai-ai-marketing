type BreadcrumbListParams = {
  pageUrl: string;
  columnName: string;
  columnUrl: string;
  title: string;
};

export function buildBreadcrumbList({
  pageUrl,
  columnName,
  columnUrl,
  title,
}: BreadcrumbListParams) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.weilai.wang/' },
      { '@type': 'ListItem', position: 2, name: columnName, item: columnUrl },
      { '@type': 'ListItem', position: 3, name: title, item: pageUrl },
    ],
  };
}
