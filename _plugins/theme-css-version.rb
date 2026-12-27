require 'digest'

Jekyll::Hooks.register :site, :post_render do |site|
  path = "/assets/css/#{site.config['theme']}.css"
  stylesheet = site.pages.find { |page| page.url == path }
  next unless stylesheet

  version = Digest::SHA256.hexdigest(stylesheet.output)[0, 12]
  (site.pages + site.docs_to_write).each do |page|
    next unless page.output_ext == '.html'

    page.output = page.output.sub(%Q(#{path}"), %Q(#{path}?v=#{version}"))
  end
end
